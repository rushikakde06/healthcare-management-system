import os
import uuid
import asyncio  # ← ADD
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import httpx


from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.consultation import Consultation
from app.models.notification import Notification
from app.models.user import User
from app.schemas.consultation import CreateConsultationRequest, UpdateStatusRequest, RescheduleRequest
from app.services.email_service import send_consultation_approved_email
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks  # ← ADD BackgroundTasks

from datetime import datetime, timezone
import pytz

def format_datetime(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        # Naive datetime — assume UTC
        dt = dt.replace(tzinfo=timezone.utc)
    # IST (India)
    ist = pytz.timezone("Asia/Kolkata")
    dt_ist = dt.astimezone(ist)
    return dt_ist.strftime("%Y-%m-%d %H:%M:%S IST")

load_dotenv()

router = APIRouter(prefix="/consultations", tags=["Consultations"])
JITSI_DOMAIN = os.getenv("JITSI_DOMAIN", "meet.jit.si")


# ─── CALENDAR ENDPOINT ───
@router.get("/calendar")
def get_doctor_calendar(
    start_date: str,
    end_date: str,
    doctor_id: int = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from app.models.patient import Patient
    
    if current_user.role != "DOCTOR" and current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Not authorized")
        
    target_doctor_id = doctor_id if doctor_id else current_user.id
    
    try:
        start_dt = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
        end_dt = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
    except ValueError:
        start_dt = datetime.strptime(start_date, "%Y-%m-%d")
        end_dt = datetime.strptime(end_date, "%Y-%m-%d")
        end_dt = end_dt.replace(hour=23, minute=59, second=59)

    results = db.query(Consultation, User, Patient)\
        .join(User, Consultation.patient_id == User.id)\
        .outerjoin(Patient, Patient.user_id == User.id)\
        .filter(
            Consultation.doctor_id == target_doctor_id,
            Consultation.scheduled_at >= start_dt,
            Consultation.scheduled_at <= end_dt
        )\
        .order_by(Consultation.scheduled_at.asc())\
        .all()
        
    calendar_items = []
    for c, u, p in results:
        calendar_items.append({
            "id": c.id,
            "doctor_id": c.doctor_id,
            "patient_id": c.patient_id,
            "patient_name": u.name,
            "patient_details": {
                "age": "N/A", 
                "gender": p.gender if p else "N/A"
            },
            "scheduled_at": c.scheduled_at.isoformat() if hasattr(c.scheduled_at, 'isoformat') else c.scheduled_at,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "status": c.status,
            "notes": c.notes,
            "jitsi_url": f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}" if getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id else None,
            "created_at": c.created_at.isoformat() if hasattr(c, "created_at") and c.created_at else None,
            "updated_at": c.updated_at.isoformat() if hasattr(c, "updated_at") and c.updated_at else None
        })
        
    return calendar_items


# ─── PATIENT CALENDAR ENDPOINT ───
@router.get("/patient-calendar")
def get_patient_calendar(
    start_date: str,
    end_date: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns all consultations for the authenticated patient within the given
    date range.
    Access: PATIENT only.
    """
    from app.models.doctor import Doctor

    if current_user.role != "PATIENT":
        raise HTTPException(status_code=403, detail="Only patients can access this endpoint")

    # ── Parse date range (supports both ISO-8601 and plain YYYY-MM-DD) ──
    try:
        start_dt = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
        end_dt   = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
    except ValueError:
        start_dt = datetime.strptime(start_date, "%Y-%m-%d")
        end_dt   = datetime.strptime(end_date,   "%Y-%m-%d")
        end_dt   = end_dt.replace(hour=23, minute=59, second=59)

    # ── Query: join doctor User + Doctor profile ──
    results = (
        db.query(Consultation, User, Doctor)
        .join(User,   Consultation.doctor_id == User.id)
        .outerjoin(Doctor, Doctor.user_id   == User.id)
        .filter(
            Consultation.patient_id  == current_user.id,
            Consultation.scheduled_at >= start_dt,
            Consultation.scheduled_at <= end_dt
        )
        .order_by(Consultation.scheduled_at.asc())
        .all()
    )

    calendar_items = []
    for c, doctor_user, doctor_profile in results:
        calendar_items.append({
            "id":               c.id,
            "doctor_id":        c.doctor_id,
            "patient_id":       c.patient_id,
            "doctor_name":      doctor_user.name if doctor_user else "N/A",
            "doctor_details": {
                "specialization": doctor_profile.specialization if doctor_profile else "N/A",
                "experience":     doctor_profile.experience     if doctor_profile else "N/A",
                "city":           doctor_profile.city           if doctor_profile else "N/A",
            },
            "scheduled_at":     c.scheduled_at.isoformat() if hasattr(c.scheduled_at, "isoformat") else c.scheduled_at,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "status":           c.status,
            "notes":            c.notes,
            "jitsi_url": (
                f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"
                if getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id
                else None
            ),
            "created_at": c.created_at.isoformat() if hasattr(c, "created_at") and c.created_at else None,
            "updated_at": c.updated_at.isoformat() if hasattr(c, "updated_at") and c.updated_at else None,
        })

    return calendar_items


# CREATE
@router.post("/")
def create_consultation(
    payload: CreateConsultationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    doctor = db.query(User).filter(
        User.id == payload.doctor_id,
        User.role == "DOCTOR"
    ).first()

    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    # Only generate a jitsi room for video consultations
    jitsi_room = None
    if payload.consultation_type == "video":
        import re
        
        # Get patient first name (alphanumeric only to ensure safe URL)
        patient_name_parts = (current_user.name or "Patient").split()
        patient_first_name = re.sub(r'[^a-zA-Z0-9]', '', patient_name_parts[0]) if patient_name_parts else "Patient"

        # Get doctor last name (strip any existing "Dr." prefix first)
        doc_name_clean = re.sub(r'^Dr\.?\s*', '', doctor.name or "Doctor", flags=re.IGNORECASE)
        doc_name_parts = doc_name_clean.split()
        doc_last_name = re.sub(r'[^a-zA-Z0-9]', '', doc_name_parts[-1]) if doc_name_parts else "Doctor"

        # Clear, descriptive room name — "Consultation-Dr-Joshi-with-Patient-Mina"
        jitsi_room = f"Consultation-Dr-{doc_last_name}-with-Patient-{patient_first_name}"

    consultation = Consultation(
        patient_id=current_user.id,
        doctor_id=payload.doctor_id,
        scheduled_at=payload.scheduled_at,
        notes=payload.notes,
        consultation_type=payload.consultation_type,
        jitsi_room_id=jitsi_room
    )
    db.add(consultation)
    db.commit()
    db.refresh(consultation)

    # Notify doctor
    meeting_type_label = "Video Call" if payload.consultation_type == "video" else "In-Person"
    notification = Notification(
        doctor_id=payload.doctor_id,
        patient_id=None,
        consultation_id=consultation.id,
        type="new_request",
        message=(
            f"New {meeting_type_label} consultation request from {current_user.name}. "
            f"Scheduled at: {payload.scheduled_at}. "
            f"Notes: {payload.notes or 'No notes'}"
        ),
        scheduled_at=payload.scheduled_at
    )
    db.add(notification)
    db.commit()

    return {
        "success": True,
        "consultation_id": consultation.id,
        "consultation_type": consultation.consultation_type,
        "scheduled_at": format_datetime(consultation.scheduled_at),
        "status": consultation.status,
        "message": "Consultation request sent. Waiting for doctor approval."
    }


# GET ALL
@router.get("/")
def get_my_consultations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "PATIENT":
        rows = db.query(Consultation).filter(
            Consultation.patient_id == current_user.id
        ).all()
    elif current_user.role == "DOCTOR":
        rows = db.query(Consultation).filter(
            Consultation.doctor_id == current_user.id
        ).all()
    else:
        rows = db.query(Consultation).all()

    result = []
    for c in rows:

        # AUTO COMPLETE CHECK
        # Only applies to VIDEO consultations with a Jibri recording file
        # In-person consultations are completed by the doctor manually
        if c.status == "confirmed" and c.consultation_type == "video" and c.jitsi_room_id:
            from app.core.config import settings
            recordings_path = settings.JIBRI_RECORDINGS_PATH
            recording_found = False

            if os.path.exists(recordings_path):
                for root, dirs, files in os.walk(recordings_path):
                    for f in files:
                        if c.jitsi_room_id in f:
                            recording_found = True
                            break
                    if recording_found:
                        break

            # Recording file present → meeting end → auto complete
            if recording_found:
                c.status = "completed"
                db.commit()

        item = {
            "consultation_id": c.id,
            "patient_id": c.patient_id,
            "doctor_id": c.doctor_id,
            "scheduled_at": format_datetime(c.scheduled_at),
            "status": c.status,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "notes": c.notes,
            "created_at": format_datetime(c.created_at)
        }

        # Only add jitsi_url for video consultations that have a room
        if c.status == "confirmed" and getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id:
            item["jitsi_url"] = f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"

        result.append(item)

    return result


# GET COMPLETED
@router.get("/completed")
def get_completed_consultations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "PATIENT":
        rows = db.query(Consultation).filter(
            Consultation.patient_id == current_user.id,
            Consultation.status == "completed"
        ).all()
    elif current_user.role == "DOCTOR":
        rows = db.query(Consultation).filter(
            Consultation.doctor_id == current_user.id,
            Consultation.status == "completed"
        ).all()
    else:
        rows = db.query(Consultation).filter(
            Consultation.status == "completed"
        ).all()

    return {
        "total": len(rows),
        "consultations": [
            {
                "consultation_id": c.id,
                "patient_id": c.patient_id,
                "doctor_id": c.doctor_id,
                "scheduled_at": format_datetime(c.scheduled_at),
                "status": c.status,
                "consultation_type": getattr(c, "consultation_type", "video"),
                "jitsi_room_id": c.jitsi_room_id if getattr(c, "consultation_type", "video") == "video" else None,
                "jitsi_url": f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}" if getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id else None,
                "notes": c.notes,
                "created_at": format_datetime(c.created_at)
            }
            for c in rows
        ]
    }


# GET PENDING REQUESTS
@router.get("/pending/requests")
def get_pending_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors allowed")

    rows = db.query(Consultation).filter(
        Consultation.doctor_id == current_user.id,
        Consultation.status == "pending"
    ).order_by(Consultation.created_at.desc()).all()

    result = []
    for c in rows:
        patient = db.query(User).filter(User.id == c.patient_id).first()
        result.append({
            "consultation_id": c.id,
            "patient_id": c.patient_id,
            "patient_name": patient.name if patient else None,
            "scheduled_at": format_datetime(c.scheduled_at),
            "status": c.status,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "notes": c.notes,
            "created_at": format_datetime(c.created_at)
        })

    return {
        "total": len(result),
        "pending_requests": result
    }


# GET APPROVED REQUESTS
@router.get("/approved/requests")
def get_approved_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "DOCTOR":
        rows = db.query(Consultation).filter(
            Consultation.doctor_id == current_user.id,
            Consultation.status == "confirmed"
        ).order_by(Consultation.created_at.desc()).all()
    elif current_user.role == "PATIENT":
        rows = db.query(Consultation).filter(
            Consultation.patient_id == current_user.id,
            Consultation.status == "confirmed"
        ).order_by(Consultation.created_at.desc()).all()
    else:
        rows = db.query(Consultation).filter(
            Consultation.status == "confirmed"
        ).all()

    result = []
    for c in rows:
        patient = db.query(User).filter(User.id == c.patient_id).first()
        doctor = db.query(User).filter(User.id == c.doctor_id).first()
        c_type = getattr(c, "consultation_type", "video")
        item = {
            "consultation_id": c.id,
            "patient_name": patient.name if patient else None,
            "doctor_name": doctor.name if doctor else None,
            "scheduled_at": format_datetime(c.scheduled_at),
            "status": c.status,
            "consultation_type": c_type,
            "notes": c.notes,
            "created_at": format_datetime(c.created_at)
        }
        if c_type == "video" and c.jitsi_room_id:
            item["jitsi_url"] = f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"
        result.append(item)

    return {
        "total": len(result),
        "approved_requests": result
    }


# GET REJECTED REQUESTS
@router.get("/rejected/requests")
def get_rejected_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "DOCTOR":
        rows = db.query(Consultation).filter(
            Consultation.doctor_id == current_user.id,
            Consultation.status == "cancelled"
        ).order_by(Consultation.created_at.desc()).all()
    elif current_user.role == "PATIENT":
        rows = db.query(Consultation).filter(
            Consultation.patient_id == current_user.id,
            Consultation.status == "cancelled"
        ).order_by(Consultation.created_at.desc()).all()
    else:
        rows = db.query(Consultation).filter(
            Consultation.status == "cancelled"
        ).all()

    result = []
    for c in rows:
        patient = db.query(User).filter(User.id == c.patient_id).first()
        doctor = db.query(User).filter(User.id == c.doctor_id).first()
        result.append({
            "consultation_id": c.id,
            "patient_name": patient.name if patient else None,
            "doctor_name": doctor.name if doctor else None,
            "scheduled_at": format_datetime(c.scheduled_at),
            "status": c.status,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "notes": c.notes,
            "created_at": format_datetime(c.created_at)
        })

    return {
        "total": len(result),
        "rejected_requests": result
    }


# JITSI HEALTH CHECK
@router.get("/jitsi/health")
async def check_jitsi(
    current_user: User = Depends(get_current_user)
):
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(f"https://{JITSI_DOMAIN}")
        return {
            "jitsi_domain": JITSI_DOMAIN,
            "status": "online" if response.status_code == 200 else "error",
            "status_code": response.status_code
        }
    except Exception as e:
        return {
            "jitsi_domain": JITSI_DOMAIN,
            "status": "offline",
            "error": str(e)
        }


# APPROVE
@router.post("/{consultation_id}/approve")
def approve_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors can approve consultations"
        )

    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if c.doctor_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="This consultation is not yours"
        )

    if c.status != "pending":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot approve — current status is: {c.status}"
        )

    c.status = "confirmed"
    db.commit()

# ── Patient info fetch ──
    patient_user = db.query(User).filter(User.id == c.patient_id).first()

    # Build notification message based on consultation type
    if c.consultation_type == "in_person":
        notification_message = (
            f"Your in-person consultation has been approved by {current_user.name}. "
            f"Scheduled at: {format_datetime(c.scheduled_at)}. "
            f"Please visit the clinic at the scheduled time."
        )
        meeting_link = None
    else:
        meeting_link = f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"
        notification_message = (
            f"Your consultation has been approved by {current_user.name}. "
            f"Scheduled at: {format_datetime(c.scheduled_at)}. "
            f"Join here: {meeting_link}"
        )

    notification = Notification(
        patient_id=c.patient_id,
        consultation_id=consultation_id,
        type="approved",
        message=notification_message,
        meeting_link=meeting_link,
        scheduled_at=c.scheduled_at
    )
    db.add(notification)
    db.commit()

    # ── Email send to patient ──
    email_sent = False
    if patient_user:
        email_sent = send_consultation_approved_email(
            patient_email=patient_user.email,
            patient_name=patient_user.name,
            doctor_name=current_user.name,
            scheduled_at=format_datetime(c.scheduled_at),
            meeting_link=meeting_link,
            consultation_type=c.consultation_type,
            notes=c.notes
        )

    response = {
        "success": True,
        "consultation_id": consultation_id,
        "consultation_type": c.consultation_type,
        "status": "confirmed",
        "scheduled_at": format_datetime(c.scheduled_at),
        "message": (
            "Approved — patient notified via app + email ✅"
            if email_sent else
            "Approved — patient notified via app ⚠️ email failed"
        )
    }

    if c.consultation_type == "video" and meeting_link:
        response["meeting_link"] = meeting_link

    return response


# REJECT
@router.post("/{consultation_id}/reject")
def reject_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors can reject consultations"
        )

    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if c.doctor_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="This consultation is not yours"
        )

    if c.status != "pending":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot reject — current status is: {c.status}"
        )

    c.status = "cancelled"
    db.commit()

    notification = Notification(
        patient_id=c.patient_id,
        consultation_id=consultation_id,
        type="rejected",
        message=(
            f"Your consultation request has been rejected by {current_user.name}. "
            f"Please choose another doctor or reschedule."
        )
    )
    db.add(notification)
    db.commit()

    return {
        "success": True,
        "consultation_id": consultation_id,
        "consultation_type": getattr(c, "consultation_type", "video"),
        "status": "cancelled",
        "message": "Consultation rejected and patient notified"
    }





# ─── RESCHEDULE ───
@router.post("/{consultation_id}/reschedule")
def reschedule_consultation(
    consultation_id: int,
    payload: RescheduleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "PATIENT":
        raise HTTPException(status_code=403, detail="Only patients can reschedule")

    c = db.query(Consultation).filter(
        Consultation.id == consultation_id,
        Consultation.patient_id == current_user.id  # ← only own consultation
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if c.status != "cancelled":
        raise HTTPException(
            status_code=400,
            detail=f"Only cancelled consultations can be rescheduled. Current: {c.status}"
        )

    # ── Reschedule karo ──
    old_time = format_datetime(c.scheduled_at)
    c.scheduled_at = payload.scheduled_at
    c.status = "pending"
    c.notes = payload.notes or c.notes
    db.commit()
    db.refresh(c)

    # ── Doctor notification ──
    notification = Notification(
        doctor_id=c.doctor_id,
        patient_id=None,
        consultation_id=consultation_id,
        type="new_request",
        message=(
            f"Consultation rescheduled by {current_user.name}. "
            f"Old time: {old_time}. "
            f"New time: {format_datetime(c.scheduled_at)}. "
            f"Notes: {c.notes or 'No notes'}"
        ),
        scheduled_at=c.scheduled_at
    )
    db.add(notification)
    db.commit()

    return {
        "success": True,
        "consultation_id": c.id,
        "status": "pending",
        "old_scheduled_at": old_time,
        "new_scheduled_at": format_datetime(c.scheduled_at),
        "message": "Consultation rescheduled — waiting for doctor approval"
    }


# GET SINGLE
@router.get("/{consultation_id}")
def get_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if current_user.role == "DOCTOR" and c.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="this is not your consultation")

    response = {
        "consultation_id": c.id,
        "patient_id": c.patient_id,
        "doctor_id": c.doctor_id,
        "scheduled_at": format_datetime(c.scheduled_at),
        "status": c.status,
        "consultation_type": getattr(c, "consultation_type", "video"),
        "notes": c.notes,
        "created_at": format_datetime(c.created_at)
    }

    if c.status == "confirmed" and getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id:
        response["jitsi_url"] = f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"

    return response


# Background helper — sync wrapper
def _run_auto_transcribe(recording_file: str, consultation_id: int, db: Session):
    import asyncio
    from app.core.recording_watcher import process_recording

    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        loop.run_until_complete(
            process_recording(recording_file, consultation_id, db)
        )
    finally:
        loop.close()


# UPDATE STATUS
@router.put("/{consultation_id}/status")
def update_status(
    consultation_id: int,
    payload: UpdateStatusRequest,
    background_tasks: BackgroundTasks,   # ← ADD
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    valid = ["pending", "confirmed", "completed", "cancelled", "rejected"]
    if payload.status not in valid:
        raise HTTPException(
            status_code=400,
            detail=f"Status must be: {valid}"
        )

    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    c.status = payload.status
    db.commit()

    # AUTO TRANSCRIPT — after completed (only for video consultations with a Jibri recording)
    if payload.status == "completed" and getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id:
        from app.core.config import settings

        recordings_path = settings.JIBRI_RECORDINGS_PATH
        recording_file = None

        if os.path.exists(recordings_path):
            for root, dirs, files in os.walk(recordings_path):
                for f in files:
                    if c.jitsi_room_id in f and (
                        f.endswith(".mp4") or f.endswith(".webm")
                    ):
                        recording_file = os.path.join(root, f)
                        break
                if recording_file:
                    break

        if recording_file:
            background_tasks.add_task(
                _run_auto_transcribe,
                recording_file,
                consultation_id,
                db
            )
            return {
                "success": True,
                "status": payload.status,
                "recording_found": True,
                "message": "Transcript generating in background..."
            }
        else:
            return {
                "success": True,
                "status": payload.status,
                "recording_found": False,
                "message": "No recording found"
            }

    return {"success": True, "status": payload.status}


# Background transcription helper
async def _auto_transcribe(recording_file: str, consultation_id: int, db: Session):
    from app.core.recording_watcher import process_recording
    await process_recording(recording_file, consultation_id, db)


# DELETE
@router.delete("/{consultation_id}")
def delete_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    db.delete(c)
    db.commit()
    return {"success": True, "msg": "Consultation deleted"}


# JOIN
@router.get("/{consultation_id}/join")
def join_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if current_user.id not in [c.patient_id, c.doctor_id]:
        raise HTTPException(status_code=403, detail="Access denied")

    if c.status == "cancelled":
        raise HTTPException(status_code=400, detail="Consultation cancelled")

    if c.status == "completed":
        raise HTTPException(status_code=400, detail="Consultation already completed")

    if c.status != "confirmed":
        raise HTTPException(
            status_code=400,
            detail="Consultation not confirmed yet — waiting for doctor approval"
        )

    response = {
        "consultation_id": c.id,
        "consultation_type": getattr(c, "consultation_type", "video"),
        "scheduled_at": format_datetime(c.scheduled_at),
        "status": c.status,
    }
    # Only video consultations have a Jitsi room to join
    if getattr(c, "consultation_type", "video") == "video" and c.jitsi_room_id:
        response["jitsi_room_id"] = c.jitsi_room_id
        response["jitsi_url"] = f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"
        response["msg"] = "Click jitsi_url to join video call"
    else:
        response["msg"] = "In-person consultation — please visit the clinic"
    return response



# ─── PATIENT — COMPLETED DOCTORS LIST ───
@router.get("/my/completed-doctors")
def get_my_completed_doctors(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "PATIENT":
        raise HTTPException(status_code=403, detail="Only patients allowed")

    rows = db.query(Consultation).filter(
        Consultation.patient_id == current_user.id,
        Consultation.status == "completed"
    ).order_by(Consultation.created_at.desc()).all()

    if not rows:
        return {
            "total": 0,
            "message": "No completed consultations found",
            "doctors": []
        }

    # Unique doctors — same doctor multiple times 
    seen_doctors = {}
    result = []

    for c in rows:
        doctor_user = db.query(User).filter(User.id == c.doctor_id).first()

        from app.models.doctor import Doctor
        doctor_info = db.query(Doctor).filter(
            Doctor.user_id == c.doctor_id
        ).first()

        # Doctors data
        doctor_data = {
            "doctor_id": c.doctor_id,
            "doctor_name": doctor_user.name if doctor_user else "N/A",
            "specialization": doctor_info.specialization if doctor_info else "N/A",
            "city": doctor_info.city if doctor_info else "N/A",
            "consultations": []
        }

        # This doctor consultation detail
        consultation_detail = {
            "consultation_id": c.id,
            "scheduled_at": format_datetime(c.scheduled_at),
            "status": c.status,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "notes": c.notes,
            "created_at": format_datetime(c.created_at)
        }

        if c.doctor_id not in seen_doctors:
            seen_doctors[c.doctor_id] = len(result)
            doctor_data["consultations"].append(consultation_detail)
            doctor_data["total_consultations"] = 1
            result.append(doctor_data)
        else:
            # Same doctor — do consultation add 
            idx = seen_doctors[c.doctor_id]
            result[idx]["consultations"].append(consultation_detail)
            result[idx]["total_consultations"] += 1

    return {
        "total_doctors": len(seen_doctors),
        "total_consultations": len(rows),
        "doctors": result
    }


@router.get("/doctor/upcoming")
def get_upcoming_appointments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors allowed"
        )

    now = datetime.utcnow()

    rows = db.query(Consultation).filter(
        Consultation.doctor_id == current_user.id,
        Consultation.scheduled_at >= now
    ).order_by(
        Consultation.scheduled_at.asc()
    ).all()

    result = []

    for c in rows:
        patient = db.query(User).filter(
            User.id == c.patient_id
        ).first()

        result.append({
            "consultation_id": c.id,
            "patient_id": c.patient_id,
            "patient_name": patient.name if patient else None,
            "patient_email": patient.email if patient else None,
            "scheduled_at": format_datetime(c.scheduled_at),
            "status": c.status,
            "consultation_type": getattr(c, "consultation_type", "video"),
            "notes": c.notes
        })

    return {
        "total": len(result),
        "appointments": result
    }



