# app/api/prescription.py
from fastapi.responses import StreamingResponse
from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer,
    Table, TableStyle, HRFlowable, KeepTogether, Flowable
)
from app.models.doctor import Doctor
from app.models.patient import Patient

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.prescription import Prescription
from app.models.consultation import Consultation
from app.models.user import User
from app.models.transcript import Transcript
from app.models.patient_report import PatientReport
from app.schemas.prescription import CreatePrescriptionRequest, UpdatePrescriptionRequest
from app.services.ai_prescription_service import generate_ai_prescription

router = APIRouter(prefix="/prescriptions", tags=["Prescriptions"])


# ── Helper — access control ──
def _get_prescription_or_403(
    prescription_id: int,
    current_user: User,
    db: Session
) -> Prescription:
    p = db.query(Prescription).filter(
        Prescription.id == prescription_id
    ).first()

    if not p:
        raise HTTPException(status_code=404, detail="Prescription not found")

    if current_user.role == "DOCTOR":
        if current_user.id != p.doctor_id:
            raise HTTPException(status_code=403, detail="Access denied — not your prescription")

    elif current_user.role == "PATIENT":
        if current_user.id != p.patient_id:
            raise HTTPException(status_code=403, detail="Access denied — not your prescription")

    elif current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Access denied")

    return p


# ─── GENERATE AI DRAFT ───
@router.post("/generate-ai/{consultation_id}")
def generate_ai_prescription_endpoint(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors allowed")

    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
        
    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This is not your consultation")

    transcripts = db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id
    ).order_by(Transcript.created_at).all()

    if not transcripts:
        raise HTTPException(status_code=404, detail="No transcript found. Please generate transcript first.")

    full_transcript = "\n".join([f"{t.speaker.upper()}: {t.text}" for t in transcripts])

    summary_report = db.query(PatientReport).filter(
        PatientReport.consultation_id == consultation_id
    ).order_by(PatientReport.created_at.desc()).first()

    summary_text = summary_report.impression if summary_report else ""

    ai_result = generate_ai_prescription(full_transcript, summary_text)
    if not ai_result["success"]:
        raise HTTPException(status_code=500, detail=ai_result["error"])

    data = ai_result["data"]
    
    draft = db.query(Prescription).filter(
        Prescription.consultation_id == consultation_id,
        Prescription.is_ai_draft == True
    ).first()

    if draft:
        draft.diagnosis = data.get("diagnosis", "")
        draft.medicines = data.get("medicines", [])
        draft.notes = data.get("notes", "")
        draft.investigations = data.get("investigations", [])
    else:
        draft = Prescription(
            consultation_id=consultation_id,
            doctor_id=current_user.id,
            patient_id=consultation.patient_id,
            diagnosis=data.get("diagnosis", ""),
            medicines=data.get("medicines", []),
            notes=data.get("notes", ""),
            investigations=data.get("investigations", []),
            is_ai_draft=True
        )
        db.add(draft)

    db.commit()
    db.refresh(draft)

    return {
        "success": True,
        "prescription_id": draft.id,
        "diagnosis": draft.diagnosis,
        "medicines": draft.medicines,
        "notes": draft.notes,
        "investigations": draft.investigations,
        "reference_nutritionist": draft.reference_nutritionist,
        "reference_physiotherapist": draft.reference_physiotherapist,
        "reference_other": draft.reference_other,
        "follow_up_date": draft.follow_up_date,
        "is_ai_draft": draft.is_ai_draft,
        "created_at": str(draft.created_at)
    }


# ─── CREATE ───
@router.post("/")
def create_prescription(
    payload: CreatePrescriptionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors allowed")

    consultation = db.query(Consultation).filter(
        Consultation.id == payload.consultation_id,
        Consultation.doctor_id == current_user.id  
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    prescription = Prescription(
        consultation_id=payload.consultation_id,
        doctor_id=current_user.id,
        patient_id=consultation.patient_id,
        diagnosis=payload.diagnosis,
        medicines=[m.dict() for m in payload.medicines],
        notes=payload.notes,
        investigations=payload.investigations,
        reference_nutritionist=payload.reference_nutritionist,
        reference_physiotherapist=payload.reference_physiotherapist,
        reference_other=payload.reference_other,
        follow_up_date=payload.follow_up_date,
        is_ai_draft=False
    )

    db.add(prescription)
    db.commit()
    db.refresh(prescription)

    return {
        "success": True,
        "prescription_id": prescription.id,
        "diagnosis": prescription.diagnosis,
        "medicines": prescription.medicines,
        "notes": prescription.notes,
        "investigations": prescription.investigations,
        "reference_nutritionist": prescription.reference_nutritionist,
        "reference_physiotherapist": prescription.reference_physiotherapist,
        "reference_other": prescription.reference_other,
        "follow_up_date": prescription.follow_up_date,
        "created_at": str(prescription.created_at)
    }


# ─── UPDATE ← NEW ───
@router.put("/{prescription_id}")
def update_prescription(
    prescription_id: int,
    payload: UpdatePrescriptionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can edit")

    p = db.query(Prescription).filter(
        Prescription.id == prescription_id,
        Prescription.doctor_id == current_user.id 
    ).first()

    if not p:
        raise HTTPException(status_code=404, detail="Prescription not found")

    if payload.diagnosis is not None:
        p.diagnosis = payload.diagnosis

    if payload.medicines is not None:
        p.medicines = [m.dict() for m in payload.medicines]

    if payload.notes is not None:
        p.notes = payload.notes

    if payload.investigations is not None:
        p.investigations = payload.investigations
    if payload.reference_nutritionist is not None:
        p.reference_nutritionist = payload.reference_nutritionist
    if payload.reference_physiotherapist is not None:
        p.reference_physiotherapist = payload.reference_physiotherapist
    if payload.reference_other is not None:
        p.reference_other = payload.reference_other
    if payload.follow_up_date is not None:
        p.follow_up_date = payload.follow_up_date

    db.commit()
    db.refresh(p)

    return {
        "success": True,
        "prescription_id": p.id,
        "diagnosis": p.diagnosis,
        "medicines": p.medicines,
        "notes": p.notes,
        "investigations": p.investigations,
        "reference_nutritionist": p.reference_nutritionist,
        "reference_physiotherapist": p.reference_physiotherapist,
        "reference_other": p.reference_other,
        "follow_up_date": p.follow_up_date,
        "updated_at": str(p.updated_at) if hasattr(p, 'updated_at') else None
    }


# ─── GET ALL ───
@router.get("/")
def get_all_prescriptions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "PATIENT":
        rows = db.query(Prescription).filter(
            Prescription.patient_id == current_user.id,
            Prescription.is_ai_draft == False
        ).order_by(Prescription.created_at.desc()).all()

    elif current_user.role == "DOCTOR":
        rows = db.query(Prescription).filter(
            Prescription.doctor_id == current_user.id,
            Prescription.is_ai_draft == False
        ).order_by(Prescription.created_at.desc()).all()

    else:
        rows = db.query(Prescription).order_by(
            Prescription.created_at.desc()
        ).all()

    result = []
    for p in rows:
        doctor = db.query(User).filter(User.id == p.doctor_id).first()
        patient = db.query(User).filter(User.id == p.patient_id).first()
        result.append({
            "prescription_id": p.id,
            "consultation_id": p.consultation_id,
            "doctor_name": doctor.name if doctor else None,
            "patient_name": patient.name if patient else None,
            "diagnosis": p.diagnosis,
            "medicines": p.medicines,
            "notes": p.notes,
            "investigations": p.investigations,
            "reference_nutritionist": p.reference_nutritionist,
            "reference_physiotherapist": p.reference_physiotherapist,
            "reference_other": p.reference_other,
            "follow_up_date": p.follow_up_date,
            "created_at": str(p.created_at)
        })

    return {"total": len(result), "prescriptions": result}


# ─── GET SINGLE ───
@router.get("/consultation/{consultation_id}")
def get_by_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    p = db.query(Prescription).filter(
        Prescription.consultation_id == consultation_id
    ).order_by(Prescription.is_ai_draft.asc(), Prescription.created_at.desc()).first()

    if not p:
        raise HTTPException(status_code=404, detail="No prescription found")

    # Access control
    if current_user.role == "DOCTOR":
        if current_user.id != p.doctor_id:
            raise HTTPException(status_code=403, detail="Access denied")
    elif current_user.role == "PATIENT":
        if current_user.id != p.patient_id:
            raise HTTPException(status_code=403, detail="Access denied")
    elif current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Access denied")

    doctor = db.query(User).filter(User.id == p.doctor_id).first()
    patient = db.query(User).filter(User.id == p.patient_id).first()

    return {
        "prescription_id": p.id,
        "consultation_id": p.consultation_id,
        "doctor": {"id": doctor.id, "name": doctor.name},
        "patient": {"id": patient.id, "name": patient.name},
        "diagnosis": p.diagnosis,
        "medicines": p.medicines,
        "notes": p.notes,
        "investigations": p.investigations,
        "reference_nutritionist": p.reference_nutritionist,
        "reference_physiotherapist": p.reference_physiotherapist,
        "reference_other": p.reference_other,
        "follow_up_date": p.follow_up_date,
        "created_at": str(p.created_at)
    }


# ─── GET BY ID ───
@router.get("/{prescription_id}")
def get_prescription(
    prescription_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    p = _get_prescription_or_403(prescription_id, current_user, db)

    doctor = db.query(User).filter(User.id == p.doctor_id).first()
    patient = db.query(User).filter(User.id == p.patient_id).first()

    return {
        "prescription_id": p.id,
        "consultation_id": p.consultation_id,
        "doctor": {"id": doctor.id, "name": doctor.name},
        "patient": {"id": patient.id, "name": patient.name},
        "diagnosis": p.diagnosis,
        "medicines": p.medicines,
        "notes": p.notes,
        "investigations": p.investigations,
        "reference_nutritionist": p.reference_nutritionist,
        "reference_physiotherapist": p.reference_physiotherapist,
        "reference_other": p.reference_other,
        "follow_up_date": p.follow_up_date,
        "created_at": str(p.created_at)
    }


# ─── DOWNLOAD PDF ───
@router.get("/download/{prescription_id}")
def download_prescription_pdf(
    prescription_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    p = _get_prescription_or_403(prescription_id, current_user, db)

    doctor_user = db.query(User).filter(User.id == p.doctor_id).first()
    patient_user = db.query(User).filter(User.id == p.patient_id).first()
    doctor_info = db.query(Doctor).filter(Doctor.user_id == p.doctor_id).first()
    patient_info = db.query(Patient).filter(Patient.user_id == p.patient_id).first()

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        rightMargin=1.2*cm, leftMargin=1.2*cm,
        topMargin=2.0*cm, bottomMargin=2.0*cm
    )

    styles = getSampleStyleSheet()
    story = []

    # ── HEADER ──
    header_data = [[
        Paragraph("TeleHealth", ParagraphStyle(
            'brand', parent=styles['Normal'],
            fontSize=24, leading=28, fontName='Helvetica-Bold',
            textColor=colors.HexColor('#1a5276')
        )),
        Paragraph(
            f"Date: <b>{p.created_at.strftime('%d %B %Y')}</b>",
            ParagraphStyle(
                'pinfo', parent=styles['Normal'],
                fontSize=9,
                textColor=colors.HexColor('#5d6d7e'),
                alignment=2
            )
        )
    ]]
    header_table = Table(header_data, colWidths=[10.6*cm, 8.0*cm], hAlign='LEFT')
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 0.1*cm))
    story.append(Paragraph("E - P r e s c r i p t i o n", ParagraphStyle(
        'subtitle', parent=styles['Normal'],
        fontSize=10, leading=12, textColor=colors.HexColor('#5d6d7e')
    )))
    story.append(Spacer(1, 0.2*cm))
    story.append(HRFlowable(width="100%", thickness=2,
        color=colors.HexColor('#1a5276')))
    story.append(Spacer(1, 0.5*cm))

    lbl = ParagraphStyle('lbl', parent=styles['Normal'],
        fontSize=10, fontName='Helvetica-Bold',
        textColor=colors.HexColor('#1a5276'))
    val_style = ParagraphStyle('v', parent=styles['Normal'],
        fontSize=10, textColor=colors.HexColor('#2c3e50'))

    # ── DOCTOR + PATIENT TABLE ──
    info_data = [
        ['DOCTOR DETAILS', 'PATIENT DETAILS'],
        [f"Name: {doctor_user.name if doctor_user else 'N/A'}",
         f"Name: {patient_user.name if patient_user else 'N/A'}"],
        [f"Specialization: {doctor_info.specialization if doctor_info else 'N/A'}",
         f"Phone: {patient_info.phone if patient_info else 'N/A'}"],
        [f"License: {doctor_info.license_number if doctor_info else 'N/A'}",
         f"Gender: {patient_info.gender.upper() if patient_info and patient_info.gender else 'N/A'}"],
    ]
    info_table = Table(info_data, colWidths=[9.3*cm, 9.3*cm], hAlign='LEFT')
    info_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a5276')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#eaf0fb')]),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#bdc3c7')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('PADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(info_table)
    story.append(Spacer(1, 0.5*cm))

    # ── DIAGNOSIS ──
    story.append(Paragraph("DIAGNOSIS", lbl))
    story.append(Spacer(1, 0.2*cm))
    story.append(Paragraph(p.diagnosis or "N/A", val_style))
    story.append(Spacer(1, 0.5*cm))




    # ── TREATMENT ADVICE TABLE ───────────────────────────────────────────────
    story.append(Paragraph("TREATMENT ADVISED", lbl))
    story.append(Spacer(1, 0.2*cm))

    # Custom scalable vector Checkbox Flowable
    class Checkbox(Flowable):
        def __init__(self, checked=False, size=7.5):
            Flowable.__init__(self)
            self.checked = checked
            self.size = size
            self.width = size
            self.height = size

        def draw(self):
            self.canv.saveState()
            self.canv.setLineWidth(0.8)
            self.canv.setStrokeColor(colors.HexColor('#34495e'))
            
            # Draw the empty square outline
            self.canv.rect(0, 0, self.size, self.size)
            
            # Draw the checkmark ✓ if true
            if self.checked:
                self.canv.setLineWidth(1.2)
                self.canv.setStrokeColor(colors.HexColor('#1a5276'))
                self.canv.line(1.5, self.size/2.5, self.size/2.5, 1.5)
                self.canv.line(self.size/2.5, 1.5, self.size-1.5, self.size-1.5)
                
            self.canv.restoreState()

    # Helper: return a checkbox flowable
    def _cb(checked: bool):
        return Checkbox(checked=checked, size=7.5)

    # Small cell style
    cell_style = ParagraphStyle(
        'Cell', parent=styles['Normal'],
        fontName='Helvetica', fontSize=7.5,
        leading=10, alignment=1   # centre
    )
    hdr_style = ParagraphStyle(
        'Hdr', parent=styles['Normal'],
        fontName='Helvetica-Bold', fontSize=7.5,
        leading=9, alignment=1, textColor=colors.white
    )
    name_style = ParagraphStyle(
        'Name', parent=styles['Normal'],
        fontName='Helvetica-Bold', fontSize=8, leading=10
    )
    instr_style = ParagraphStyle(
        'Instr', parent=styles['Normal'],
        fontName='Helvetica', fontSize=7.5, leading=10
    )

    # ── Column widths (A4 usable = 18.6 cm) ───────────────────────────────────
    # Sr | Name | Dose | Route | Morning B | Morning A | Aft B | Aft A | Eve B | Eve A | As Needed | Duration | Special
    col_w = [
        0.6*cm,   # Sr
        4.0*cm,   # Medicine
        1.5*cm,   # Dose
        1.2*cm,   # Route
        1.1*cm,   # M-Before
        1.1*cm,   # M-After
        1.1*cm,   # A-Before
        1.1*cm,   # A-After
        1.1*cm,   # E-Before
        1.1*cm,   # E-After
        0.9*cm,   # As Needed
        1.2*cm,   # Duration
        2.6*cm,   # Special Instructions
    ]

    # ── Header rows (two-level) ──────────────────────────────────────────────
    NAVY = colors.HexColor('#1a5276')
    STEEL = colors.HexColor('#2471a3')

    header_row1 = [
        Paragraph("Sr.", hdr_style),
        Paragraph("Medicine", hdr_style),
        Paragraph("Dose", hdr_style),
        Paragraph("Route", hdr_style),
        Paragraph("Morning", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("Afternoon", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("Evening", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("As\nNeeded", hdr_style),
        Paragraph("Days", hdr_style),
        Paragraph("Special\nInstructions", hdr_style),
    ]
    header_row2 = [
        Paragraph("", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("Before", hdr_style),
        Paragraph("After", hdr_style),
        Paragraph("Before", hdr_style),
        Paragraph("After", hdr_style),
        Paragraph("Before", hdr_style),
        Paragraph("After", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("", hdr_style),
        Paragraph("", hdr_style),
    ]

    table_data = [header_row1, header_row2]

    if not p.medicines:
        table_data.append([
            Paragraph("—", cell_style),
            Paragraph("No medicines prescribed.", instr_style),
            *[Paragraph("", cell_style)] * 11
        ])
    else:
        for i, med in enumerate(p.medicines, 1):
            cb = med.get('frequency_checkboxes') or {}
            table_data.append([
                Paragraph(str(i), cell_style),
                Paragraph(med.get('name') or '—', name_style),
                Paragraph(med.get('dose') or '—', cell_style),
                Paragraph(med.get('route') or 'Oral', cell_style),
                _cb(cb.get('morning_before',   False)),
                _cb(cb.get('morning_after',    False)),
                _cb(cb.get('afternoon_before', False)),
                _cb(cb.get('afternoon_after',  False)),
                _cb(cb.get('evening_before',   False)),
                _cb(cb.get('evening_after',    False)),
                _cb(cb.get('as_needed',        False)),
                Paragraph(med.get('duration') or '—', cell_style),
                Paragraph(med.get('instructions') or '', instr_style),
            ])

    med_table = Table(table_data, colWidths=col_w, repeatRows=2, hAlign='LEFT')
    med_table.setStyle(TableStyle([
        # Global grid
        ('GRID',        (0, 0), (-1, -1), 0.4, colors.HexColor('#bdc3c7')),
        ('VALIGN',      (0, 0), (-1, -1), 'MIDDLE'),
        ('PADDING',     (0, 0), (-1, -1), 3),
        # Header row 1 background
        ('BACKGROUND',  (0, 0), (-1, 0), NAVY),
        ('TEXTCOLOR',   (0, 0), (-1, 0), colors.white),
        # Header row 2 background (subheader)
        ('BACKGROUND',  (0, 1), (-1, 1), STEEL),
        ('TEXTCOLOR',   (0, 1), (-1, 1), colors.white),
        # Merge Sr, Medicine, Dose, Route, As Needed, Duration, Special across both header rows
        ('SPAN',        (0, 0), (0, 1)),   # Sr
        ('SPAN',        (1, 0), (1, 1)),   # Medicine
        ('SPAN',        (2, 0), (2, 1)),   # Dose
        ('SPAN',        (3, 0), (3, 1)),   # Route
        ('SPAN',        (10, 0), (10, 1)), # As Needed
        ('SPAN',        (11, 0), (11, 1)), # Days
        ('SPAN',        (12, 0), (12, 1)), # Special Instructions
        # Merge "Morning" across Before/After columns in row 1
        ('SPAN',        (4, 0), (5, 0)),   # Morning
        ('SPAN',        (6, 0), (7, 0)),   # Afternoon
        ('SPAN',        (8, 0), (9, 0)),   # Evening
        # Alternate row shading for data rows
        ('ROWBACKGROUNDS', (0, 2), (-1, -1), [colors.white, colors.HexColor('#eaf0fb')]),
    ]))
    story.append(med_table)
    story.append(Spacer(1, 0.5*cm))



    # ── REFERENCE SECTION ───────────────────────────────────────────────────
    ref_nutritionist    = getattr(p, 'reference_nutritionist',    False) or False
    ref_physiotherapist = getattr(p, 'reference_physiotherapist', False) or False
    ref_other           = getattr(p, 'reference_other',           None)  or ""
    follow_up_date      = getattr(p, 'follow_up_date',            None)  or ""

    ref_table = Table(
        [[
            Paragraph("<b>Reference:</b>", val_style),
            _cb(ref_nutritionist), Paragraph("Nutritionist", val_style),
            _cb(ref_physiotherapist), Paragraph("Physiotherapist", val_style),
            _cb(bool(ref_other)), Paragraph(f"Other: {ref_other if ref_other else '___________'}", val_style)
        ]],
        colWidths=[2.2*cm, 0.4*cm, 2.2*cm, 0.4*cm, 2.8*cm, 0.4*cm, 4.0*cm],
        hAlign='LEFT'
    )
    ref_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(ref_table)
    story.append(Spacer(1, 0.3*cm))

    if follow_up_date:
        story.append(Paragraph(f"<b>Follow-up Date:</b> {follow_up_date}", val_style))
        story.append(Spacer(1, 0.3*cm))

    # ── NOTES ──────────────────────────────────────────────────────────────
    if p.notes:
        story.append(Paragraph("NOTES / COUNSELLING", lbl))
        story.append(Spacer(1, 0.2*cm))
        story.append(Paragraph(p.notes, val_style))
        story.append(Spacer(1, 0.5*cm))

    # ── INVESTIGATIONS ──────────────────────────────────────────────────────
    investigations = getattr(p, 'investigations', None)
    if investigations:
        story.append(Paragraph("INVESTIGATIONS", lbl))
        story.append(Spacer(1, 0.2*cm))
        inv_text = ", ".join(investigations)
        story.append(Paragraph(inv_text, val_style))
        story.append(Spacer(1, 0.5*cm))

    # ── FOOTER ──────────────────────────────────────────────────────────────
    story.append(HRFlowable(width="100%", thickness=1,
        color=colors.HexColor('#bdc3c7')))
    story.append(Spacer(1, 0.3*cm))
    story.append(Paragraph(
        f"<i>Digitally generated by TeleHealth Platform"
        f" &nbsp;|&nbsp; {p.created_at.strftime('%d %B %Y')}</i>",
        ParagraphStyle('ft', parent=styles['Normal'],
            fontSize=8, textColor=colors.HexColor('#95a5a6'))
    ))

    doc.build(story)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=prescription_{p.id}.pdf"
        }
    )


# ─── DISCARD DRAFT ───
@router.delete("/draft/{consultation_id}")
def discard_draft_prescription(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors allowed")

    draft = db.query(Prescription).filter(
        Prescription.consultation_id == consultation_id,
        Prescription.doctor_id == current_user.id,
        Prescription.is_ai_draft == True
    ).first()

    if not draft:
        raise HTTPException(status_code=404, detail="No AI draft found to discard")

    db.delete(draft)
    db.commit()

    return {
        "success": True,
        "message": "AI draft prescription discarded successfully"
    }
