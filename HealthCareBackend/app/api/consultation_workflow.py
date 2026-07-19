"""
Post-consultation AI pipeline.

One atomic call runs everything a doctor expects after a consultation ends:
transcript -> AI clinical summary -> AI prescription draft -> status completed.

Keeping this server-side means the frontend makes a single request and the
consultation can never be left half-finalized (summary saved but status stale).
"""

import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.consultation import Consultation
from app.models.consultation_summary import ConsultationSummary
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.prescription import Prescription
from app.models.transcript import Transcript
from app.models.user import User
from app.services.ai_prescription_service import generate_ai_prescription
from app.services.consultation_ai_service import generate_consultation_summary

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/consultations", tags=["Consultation Workflow"])


class TranscriptTurn(BaseModel):
    speaker: str
    text: str


class FinalizeRequest(BaseModel):
    turns: List[TranscriptTurn]
    replace_existing: bool = True


class FinalizeResponse(BaseModel):
    success: bool
    consultation_id: int
    status: str
    transcript_turns: int
    summary: Optional[dict] = None
    prescription: Optional[dict] = None
    warnings: List[str] = []


@router.post("/{consultation_id}/finalize", response_model=FinalizeResponse)
def finalize_consultation(
    consultation_id: int,
    payload: FinalizeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Persist the consultation transcript, then generate the AI summary and
    prescription draft from it and mark the consultation completed.

    AI failures are non-fatal: the transcript is still saved and the status still
    advances, with the failure reported in `warnings`. A doctor should never lose
    a consultation record because the model was unavailable.
    """
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can finalize a consultation")

    consultation = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This is not your consultation")
    if not payload.turns:
        raise HTTPException(status_code=400, detail="No transcript turns supplied")

    warnings: List[str] = []

    # ── 1. Transcript ────────────────────────────────────────────────────────
    if payload.replace_existing:
        db.query(Transcript).filter(Transcript.consultation_id == consultation_id).delete(
            synchronize_session=False
        )

    for turn in payload.turns:
        db.add(
            Transcript(
                consultation_id=consultation_id,
                speaker=turn.speaker,
                text=turn.text,
            )
        )
    db.commit()

    full_transcript = "\n".join(f"{t.speaker.upper()}: {t.text}" for t in payload.turns)

    # ── 2. AI clinical summary ───────────────────────────────────────────────
    summary_payload = None
    summary_result = generate_consultation_summary(full_transcript)

    if summary_result["success"]:
        data = summary_result["data"]
        summary_row = (
            db.query(ConsultationSummary)
            .filter(ConsultationSummary.consultation_id == consultation_id)
            .first()
        )
        if not summary_row:
            summary_row = ConsultationSummary(consultation_id=consultation_id)
            db.add(summary_row)

        for field in (
            "chief_complaint",
            "history",
            "observations",
            "diagnosis",
            "recommendations",
            "follow_up",
            "doctor_notes",
            "summary",
        ):
            setattr(summary_row, field, data.get(field))
        summary_row.confidence_score = data.get("confidence_score")
        summary_row.source = "ai"

        db.commit()
        db.refresh(summary_row)

        summary_payload = {
            "id": summary_row.id,
            "chief_complaint": summary_row.chief_complaint,
            "history": summary_row.history,
            "observations": summary_row.observations,
            "diagnosis": summary_row.diagnosis,
            "recommendations": summary_row.recommendations,
            "follow_up": summary_row.follow_up,
            "doctor_notes": summary_row.doctor_notes,
            "summary": summary_row.summary,
            "confidence_score": summary_row.confidence_score,
            "source": summary_row.source,
        }
    else:
        warnings.append(f"AI summary unavailable: {summary_result['error']}")

    # ── 3. AI prescription draft ─────────────────────────────────────────────
    prescription_payload = None
    diagnosis_hint = (summary_payload or {}).get("diagnosis") or ""
    prescription_result = generate_ai_prescription(full_transcript, diagnosis_hint)

    if prescription_result["success"]:
        data = prescription_result["data"]
        draft = (
            db.query(Prescription)
            .filter(
                Prescription.consultation_id == consultation_id,
                Prescription.is_ai_draft == True,  # noqa: E712 — SQLAlchemy needs ==
            )
            .first()
        )
        if not draft:
            draft = Prescription(
                consultation_id=consultation_id,
                doctor_id=current_user.id,
                patient_id=consultation.patient_id,
                is_ai_draft=True,
            )
            db.add(draft)

        draft.diagnosis = data.get("diagnosis", "")
        draft.medicines = data.get("medicines", [])
        draft.notes = data.get("notes", "")
        draft.investigations = data.get("investigations", [])

        db.commit()
        db.refresh(draft)

        prescription_payload = {
            "id": draft.id,
            "diagnosis": draft.diagnosis,
            "medicines": draft.medicines,
            "investigations": draft.investigations,
            "notes": draft.notes,
            "is_ai_draft": draft.is_ai_draft,
        }
    else:
        warnings.append(f"AI prescription unavailable: {prescription_result['error']}")

    # ── 4. Advance status ────────────────────────────────────────────────────
    consultation.status = "completed"
    db.commit()

    logger.info(
        f"[FINALIZE] consultation={consultation_id} turns={len(payload.turns)} "
        f"summary={'ok' if summary_payload else 'failed'} "
        f"prescription={'ok' if prescription_payload else 'failed'}"
    )

    return FinalizeResponse(
        success=True,
        consultation_id=consultation_id,
        status=consultation.status,
        transcript_turns=len(payload.turns),
        summary=summary_payload,
        prescription=prescription_payload,
        warnings=warnings,
    )


@router.get("/{consultation_id}/summary")
def get_consultation_summary(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Fetch the stored AI summary so the doctor can review or edit it."""
    row = (
        db.query(ConsultationSummary)
        .filter(ConsultationSummary.consultation_id == consultation_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="No summary found for this consultation")

    return {
        "id": row.id,
        "consultation_id": row.consultation_id,
        "chief_complaint": row.chief_complaint,
        "history": row.history,
        "observations": row.observations,
        "diagnosis": row.diagnosis,
        "recommendations": row.recommendations,
        "follow_up": row.follow_up,
        "doctor_notes": row.doctor_notes,
        "summary": row.summary,
        "confidence_score": row.confidence_score,
        "source": row.source,
    }


@router.get("/{consultation_id}/report")
def get_consultation_report(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Everything the printable consultation report needs, in one call:
    consultation, patient, doctor, AI summary, prescription and transcript.
    """
    consultation = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if current_user.role == "DOCTOR" and consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This is not your consultation")
    if current_user.role == "PATIENT" and consultation.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="This is not your consultation")

    patient_user = db.query(User).filter(User.id == consultation.patient_id).first()
    doctor_user = db.query(User).filter(User.id == consultation.doctor_id).first()

    patient_row = (
        db.query(Patient).filter(Patient.user_id == consultation.patient_id).first()
        if consultation.patient_id
        else None
    )
    doctor_row = (
        db.query(Doctor).filter(Doctor.user_id == consultation.doctor_id).first()
        if consultation.doctor_id
        else None
    )

    summary = (
        db.query(ConsultationSummary)
        .filter(ConsultationSummary.consultation_id == consultation_id)
        .first()
    )
    prescription = (
        db.query(Prescription)
        .filter(Prescription.consultation_id == consultation_id)
        .order_by(Prescription.id.desc())
        .first()
    )
    transcripts = (
        db.query(Transcript)
        .filter(Transcript.consultation_id == consultation_id)
        .order_by(Transcript.id)
        .all()
    )

    return {
        "consultation": {
            "id": consultation.id,
            "status": consultation.status,
            "consultation_type": getattr(consultation, "consultation_type", "video"),
            "scheduled_at": str(consultation.scheduled_at) if consultation.scheduled_at else None,
            "notes": consultation.notes,
        },
        "patient": {
            "id": consultation.patient_id,
            "name": patient_user.name if patient_user else None,
            "email": patient_user.email if patient_user else None,
            "gender": patient_row.gender if patient_row else None,
            "phone": patient_row.phone if patient_row else None,
            "abha_number": patient_row.abha_number if patient_row else None,
        },
        "doctor": {
            "id": consultation.doctor_id,
            "name": doctor_user.name if doctor_user else None,
            "specialization": doctor_row.specialization if doctor_row else None,
            "license_number": doctor_row.license_number if doctor_row else None,
        },
        "summary": (
            {
                "chief_complaint": summary.chief_complaint,
                "history": summary.history,
                "observations": summary.observations,
                "diagnosis": summary.diagnosis,
                "recommendations": summary.recommendations,
                "follow_up": summary.follow_up,
                "doctor_notes": summary.doctor_notes,
                "summary": summary.summary,
                "confidence_score": summary.confidence_score,
                "source": summary.source,
            }
            if summary
            else None
        ),
        "prescription": (
            {
                "id": prescription.id,
                "diagnosis": prescription.diagnosis,
                "medicines": prescription.medicines or [],
                "investigations": prescription.investigations or [],
                "notes": prescription.notes,
                "is_ai_draft": prescription.is_ai_draft,
            }
            if prescription
            else None
        ),
        "transcript": [{"speaker": t.speaker, "text": t.text} for t in transcripts],
    }


class UpdateSummaryRequest(BaseModel):
    chief_complaint: Optional[str] = None
    history: Optional[str] = None
    observations: Optional[str] = None
    diagnosis: Optional[str] = None
    recommendations: Optional[str] = None
    follow_up: Optional[str] = None
    doctor_notes: Optional[str] = None
    summary: Optional[str] = None


@router.put("/{consultation_id}/summary")
def update_consultation_summary(
    consultation_id: int,
    payload: UpdateSummaryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Save a doctor's manual edits over the AI draft."""
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can edit a summary")

    row = (
        db.query(ConsultationSummary)
        .filter(ConsultationSummary.consultation_id == consultation_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="No summary found for this consultation")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    row.source = "edited"

    db.commit()
    db.refresh(row)

    return {"success": True, "consultation_id": consultation_id, "source": row.source}
