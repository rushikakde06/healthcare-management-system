import io
import os
import platform
import logging
import tempfile
from datetime import datetime

logger = logging.getLogger(__name__)

from docxtpl import DocxTemplate
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.shared import Inches

from app.models.consultation import Consultation
from app.models.user import User
from app.models.doctor import Doctor
from app.models.ai_report import ReportImage
# Template fetch in DB model
from app.models.report_template import ReportTemplate

from app.services.s3_service import download_image_from_s3

BASE_UPLOAD_DIR = os.getenv("REPORT_IMAGES_PATH", "/app/report_images")


def _set_cell_text(cell, text, bold_label=False):
    para = cell.paragraphs[0]
    para.clear()
    run = para.add_run(text)
    if bold_label:
        run.bold = True


def generate_report_docx(report, db, template_id: int = None) -> io.BytesIO:

    # ── Template select ──
    if template_id:
        # Doctor Select Template
        db_template = db.query(ReportTemplate).filter(
            ReportTemplate.id == template_id,
            ReportTemplate.is_active == True
        ).first()
        if db_template and os.path.exists(db_template.file_path):
            template_path = db_template.file_path
            logger.info(f"[REPORT-GEN] Using template id={template_id}")
        else:
            # Fallback — default template
            template_path = os.path.join(
                os.path.dirname(__file__), "..", "templates",
                "Telehealth_Patient_Report_template.docx"
            )
    else:
        # Default template
        template_path = os.path.join(
            os.path.dirname(__file__), "..", "templates",
            "Telehealth_Patient_Report_template.docx"
        )

    # ── Fetch consultation ──
    consultation = db.query(Consultation).filter(
        Consultation.id == report.consultation_id
    ).first()

    # ── Patient + Doctor fetch ──
    patient_user = None
    doctor_user = None

    if consultation:
        patient_user = db.query(User).filter(
            User.id == consultation.patient_id,
            User.role == "PATIENT"
        ).first()

        doctor_user = db.query(User).filter(
            User.id == consultation.doctor_id,
            User.role == "DOCTOR"
        ).first()

    # ── Template path ──
    template_path = os.path.join(
        os.path.dirname(__file__), "..", "templates",
        "Telehealth_Patient_Report_template.docx"
    )

    # ── Context ──
    context = {
        "patient_id":       report.patient_id_ref or (
                                f"PAT-{consultation.patient_id}"
                                if consultation else "N/A"
                            ),
        "registration_no":  report.registration_no or "N/A",
        "patient_name":     patient_user.name if patient_user else "N/A",
        "study":            report.study or "N/A",
        "age_gender":       f"{report.age or 'N/A'} / {report.gender or 'N/A'}",
        "examined_by":      doctor_user.name if doctor_user else (report.examined_by or "N/A"),
        "hospital_id":      report.hospital_id or "N/A",
        "date":             datetime.now().strftime("%d-%b-%Y"),
        "indication":       report.indication or "N/A",
        "scope":            report.scope or "N/A",
        "sedation":         report.sedation or "N/A",
        "extent_exam":      report.extent_exam or "N/A",
        "dre":              report.dre or "N/A",
        "terminal_ileum":   report.terminal_ileum or "N/A",
        "cecum":            report.cecum or "N/A",
        "ic_valve":         report.ic_valve or "N/A",
        "ascending_colon":  report.ascending_colon or "N/A",
        "transverse_colon": report.transverse_colon or "N/A",
        "descending_colon": report.descending_colon or "N/A",
        "sigmoid_colon":    report.sigmoid_colon or "N/A",
        "rectum":           report.rectum or "N/A",
        "limitations":      report.limitations or "N/A",
        "impression":       report.impression or "N/A",
    }

    # ── Render ──
    doc = DocxTemplate(template_path)
    doc.render(context)

    # ── Blank rows fix ──
    try:
        table3 = doc.docx.tables[3]
        _set_cell_text(table3.rows[6].cells[0], "Descending colon:", bold_label=True)
        _set_cell_text(table3.rows[6].cells[1], report.descending_colon or "N/A")
        _set_cell_text(table3.rows[8].cells[0], "Rectum:", bold_label=True)
        _set_cell_text(table3.rows[8].cells[1], report.rectum or "N/A")
    except (IndexError, AttributeError) as e:
        logger.warning(f"[REPORT-GEN] Blank row inject failed: {type(e).__name__}")

    # ── IMAGE INJECT ──
    try:
        images = db.query(ReportImage).filter(
            ReportImage.report_id == report.id
        ).order_by(ReportImage.slot_number).all()

        logger.info(f"[REPORT-GEN] {len(images)} images found for report")

        for img_record in images:
            slot = img_record.slot_number
            s3_url = img_record.file_path
            found = False
            tmp_path = None

            try:
                logger.info(f"[REPORT-GEN] Downloading image for slot={slot}")

                img_bytes = download_image_from_s3(s3_url)

                ext = s3_url.split(".")[-1].split("?")[0] or "png"
                with tempfile.NamedTemporaryFile(
                    delete=False, suffix=f".{ext}"
                ) as tmp:
                    tmp.write(img_bytes)
                    tmp_path = tmp.name

                for table in doc.docx.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            if f"IMAGE_SLOT_{slot}" in cell.text:
                                cell.paragraphs[0].clear()
                                run = cell.paragraphs[0].add_run()
                                run.add_picture(tmp_path, width=Inches(2.5))
                                found = True
                                break
                        if found:
                            break
                    if found:
                        break

            except Exception as e:
                logger.warning(f"[REPORT-GEN] slot={slot} inject failed: {type(e).__name__}")

            finally:
                if tmp_path and os.path.exists(tmp_path):
                    os.unlink(tmp_path)

            logger.info(f"[REPORT-GEN] slot={slot} found={found}")

    except Exception as e:
        logger.warning(f"[REPORT-GEN] Image inject failed: {type(e).__name__}")

    # ── Remove blank page ──
    for p in doc.docx.paragraphs:
        pPr = p._element.find(qn('w:pPr'))
        if pPr is None:
            pPr = OxmlElement('w:pPr')
            p._element.insert(0, pPr)
        for sp in pPr.findall(qn('w:spacing')):
            pPr.remove(sp)
        sp_el = OxmlElement('w:spacing')
        sp_el.set(qn('w:before'), '0')
        sp_el.set(qn('w:after'), '60')
        pPr.append(sp_el)

    # ── Save ──
    stream = io.BytesIO()
    doc.save(stream)
    stream.seek(0)
    return stream