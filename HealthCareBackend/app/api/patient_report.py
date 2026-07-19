# app/api/patient_report.py
import io
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.patient_report import PatientReport
from app.models.consultation import Consultation
from app.models.user import User
from app.schemas.patient_report import CreateReportRequest, UpdateReportRequest
from app.services.report_generator import generate_report_docx

router = APIRouter(prefix="/reports", tags=["Patient Reports"])


# ── CREATE ──
@router.post("/")
def create_report(
    payload: CreateReportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can create reports")

    consultation = db.query(Consultation).filter(
        Consultation.id == payload.consultation_id
    ).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    existing = db.query(PatientReport).filter(
        PatientReport.consultation_id == payload.consultation_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Report already exists. Use PUT to update.")

    report = PatientReport(**payload.dict(), created_by=current_user.id)
    db.add(report)
    db.commit()
    db.refresh(report)

    return {"success": True, "report_id": report.id, "consultation_id": report.consultation_id}


# ── GET ──
@router.get("/{report_id}")
def get_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(PatientReport).filter(PatientReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


# ── GET BY CONSULTATION ──
@router.get("/consultation/{consultation_id}")
def get_report_by_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(PatientReport).filter(
        PatientReport.consultation_id == consultation_id
    ).first()
    if not report:
        raise HTTPException(status_code=404, detail="No report for this consultation")
    return report


# ── UPDATE ──
@router.put("/{report_id}")
def update_report(
    report_id: int,
    payload: UpdateReportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can update reports")

    report = db.query(PatientReport).filter(PatientReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    for key, val in payload.dict(exclude_unset=True).items():
        setattr(report, key, val)

    db.commit()
    return {"success": True, "report_id": report_id}


# ── DOWNLOAD DOCX ──
@router.get("/{report_id}/download/docx")
def download_report_docx(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(PatientReport).filter(PatientReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    file_stream = generate_report_docx(report, db)

    return StreamingResponse(
        file_stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename=report_{report_id}.docx"}
    )


# ── DELETE ──
@router.delete("/{report_id}")
def delete_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can delete reports")

    report = db.query(PatientReport).filter(PatientReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    db.delete(report)
    db.commit()
    return {"success": True, "message": "Report deleted"}