import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer,
    Table, TableStyle, HRFlowable
)

PDF_DIR = "uploads/reports"
os.makedirs(PDF_DIR, exist_ok=True)


def generate_report_pdf(
    report, template,
    doctor_user, patient_user,
    doctor_info, patient_info,
    assets
) -> str:

    pdf_path = os.path.join(PDF_DIR, f"report_{report.id}.pdf")
    doc = SimpleDocTemplate(
        pdf_path, pagesize=A4,
        rightMargin=1.5*cm, leftMargin=1.5*cm,
        topMargin=1.5*cm, bottomMargin=1.5*cm
    )

    styles = getSampleStyleSheet()
    story = []

    bold = ParagraphStyle('bold', parent=styles['Normal'],
        fontSize=10, fontName='Helvetica-Bold')
    normal = ParagraphStyle('normal', parent=styles['Normal'],
        fontSize=9)
    center = ParagraphStyle('center', parent=styles['Normal'],
        fontSize=9, alignment=1)
    title_style = ParagraphStyle('title', parent=styles['Normal'],
        fontSize=12, fontName='Helvetica-Bold', alignment=1)

    border = colors.black
    cell_border = {
        'GRID': (0, 0, -1, -1, 0.5, border),
        'PADDING': (0, 0, -1, -1, 4),
        'VALIGN': (0, 0, -1, -1, 'MIDDLE'),
    }

    # ── HEADER TABLE ──
    # Hospital info from template or default
    header = template.header if template and template.header else {}
    hospital_name = header.get('hospital_name', 'Dr.D.Y.Patil Medical college, Hospital & Research Centre')
    dept = header.get('department', 'Dept. of Medical Gastroenterology Centre For Advance Endoscopy, Ext. No. 5956,5239.')
    address = header.get('address', 'Pimpri, Pune – 411018')
    phone = header.get('contact', 'Phone No: 02027805900, 02027825100')
    website = header.get('website', 'WebSite: www.dpu.edu.in')
    email = header.get('email', 'Email-ID: med.gastroenterology@dpy.in')

    header_text = f"""<b>{hospital_name}</b><br/>
{dept}<br/>
{address}<br/>
{phone}<br/>
{website}<br/>
{email}"""

    header_table = Table(
        [[Paragraph(header_text, normal)]],
        colWidths=[17*cm]
    )
    header_table.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.5, border),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 0.3*cm))

    # ── PATIENT INFO TABLE ──
    patient_name = patient_user.name if patient_user else "N/A"
    patient_gender = patient_info.gender if patient_info else "N/A"
    doctor_name = f"Dr. {doctor_user.name}" if doctor_user else "N/A"
    specialization = doctor_info.specialization if doctor_info else ""
    exam_date = report.created_at.strftime('%d-%b-%Y') if report.created_at else "N/A"

    content = report.content or {}

    patient_data = [
        [
            Paragraph("<b>Patient ID:</b>", normal),
            Paragraph(report.patient_id_no or str(report.patient_id), normal),
            Paragraph("<b>Registration No:</b>", normal),
            Paragraph(report.registration_no or "N/A", normal)
        ],
        [
            Paragraph("<b>Patient Name:</b>", normal),
            Paragraph(f"Mr./Ms. {patient_name}", normal),
            Paragraph("<b>Study:</b>", normal),
            Paragraph(report.study_type or "N/A", normal)
        ],
        [
            Paragraph("<b>Age / Gender:</b>", normal),
            Paragraph(patient_gender, normal),
            Paragraph("<b>Examined By:</b>", normal),
            Paragraph(f"{doctor_name} {specialization}", normal)
        ],
        [
            Paragraph("<b>Date:</b>", normal),
            Paragraph(exam_date, normal),
            Paragraph("<b>Hospital ID:</b>", normal),
            Paragraph(report.hospital_id or "N/A", normal)
        ],
    ]

    patient_table = Table(
        patient_data,
        colWidths=[3.5*cm, 5*cm, 3.5*cm, 5*cm]
    )
    patient_table.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.5, border),
        ('INNERGRID', (0, 0), (-1, -1), 0.3, colors.grey),
        ('PADDING', (0, 0), (-1, -1), 4),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(patient_table)
    story.append(Spacer(1, 0.3*cm))

    # ── REPORT TITLE ──
    story.append(Paragraph(
        f"<b>{report.study_type or 'Medical'} Report</b>",
        title_style
    ))
    story.append(Spacer(1, 0.2*cm))

    # ── CLINICAL INFO TABLE ──
    clinical_data = [
        [Paragraph("<b>Indication:</b>", normal),
         Paragraph(report.indication or content.get('indication', 'N/A'), normal)],
        [Paragraph("<b>Scope:</b>", normal),
         Paragraph(report.scope or content.get('scope', 'N/A'), normal)],
        [Paragraph("<b>Sedation:</b>", normal),
         Paragraph(report.sedation or "Nil", normal)],
        [Paragraph("<b>Extent examination:</b>", normal),
         Paragraph(report.extent_examination or content.get('extent_examination', 'N/A'), normal)],
    ]

    clinical_table = Table(clinical_data, colWidths=[4*cm, 13*cm])
    clinical_table.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.5, border),
        ('INNERGRID', (0, 0), (-1, -1), 0.3, colors.grey),
        ('PADDING', (0, 0), (-1, -1), 4),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(clinical_table)
    story.append(Spacer(1, 0.3*cm))

    # ── FINDINGS ──
    story.append(Paragraph("<b>Findings</b>", bold))
    story.append(Spacer(1, 0.1*cm))

    findings_data = [
        [Paragraph("<b>DRE:</b>", normal),
         Paragraph(content.get('dre_finding', 'Normal sphincter tone'), normal)],
        [Paragraph("<b>Terminal ileum:</b>", normal),
         Paragraph(content.get('terminal_ileum', 'Visualised Mucosa appears normal'), normal)],
        [Paragraph("<b>Cecum:</b>", normal),
         Paragraph(content.get('cecum', 'Visualised Mucosa appears normal'), normal)],
        [Paragraph("<b>IC valve:</b>", normal),
         Paragraph(content.get('ic_valve', 'Visualised Mucosa appears normal'), normal)],
        [Paragraph("<b>Ascending colon:</b>", normal),
         Paragraph(content.get('ascending_colon', 'Visualised Mucosa appears normal'), normal)],
        [Paragraph("<b>Transverse colon:</b>", normal),
         Paragraph(content.get('transverse_colon', 'Visualised Mucosa appears normal'), normal)],
        [Paragraph("<b>Sigmoid colon:</b>", normal),
         Paragraph(content.get('sigmoid_colon', 'Visualised Mucosa appears normal'), normal)],
        [Paragraph("<b>Limitations:</b>", normal),
         Paragraph(content.get('limitations', 'N/A'), normal)],
        [Paragraph("<b>Impression:</b>", normal),
         Paragraph(content.get('impression', 'N/A'), normal)],
    ]

    findings_table = Table(findings_data, colWidths=[4*cm, 13*cm])
    findings_table.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.5, border),
        ('INNERGRID', (0, 0), (-1, -1), 0.3, colors.grey),
        ('PADDING', (0, 0), (-1, -1), 4),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(findings_table)
    story.append(Spacer(1, 0.5*cm))

    # ── DIAGNOSTIC IMAGES ──
    if assets:
        from reportlab.platypus import Image as RLImage
        story.append(Paragraph("<b>Diagnostic Images</b>", bold))
        story.append(Spacer(1, 0.2*cm))
        for asset in assets:
            if os.path.exists(asset.file_path):
                try:
                    img = RLImage(asset.file_path, width=8*cm, height=6*cm)
                    story.append(img)
                    story.append(Spacer(1, 0.2*cm))
                except Exception:
                    pass

    # ── FOOTER — Doctor signatures ──
    story.append(Spacer(1, 0.5*cm))
    footer = template.footer if template and template.footer else {}
    disclaimer = footer.get('disclaimer', '')
    if disclaimer:
        story.append(Paragraph(f"<i>{disclaimer}</i>",
            ParagraphStyle('disc', parent=styles['Normal'], fontSize=8)))
        story.append(Spacer(1, 0.3*cm))

    story.append(Paragraph(
        f"<b>Dr. {doctor_user.name if doctor_user else 'N/A'}</b><br/>"
        f"{doctor_info.specialization if doctor_info else ''}<br/>"
        f"Reg. No: {doctor_info.license_number if doctor_info else 'N/A'}",
        center
    ))

    doc.build(story)
    return pdf_path