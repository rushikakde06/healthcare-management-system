from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import os

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.notification import Notification
from app.models.consultation import Consultation
from app.models.user import User

router = APIRouter(prefix="/notifications", tags=["Notifications"])

JITSI_DOMAIN = os.getenv("JITSI_DOMAIN", "meet.jit.si")


# POST — Doctor notification assign
@router.post("/assign")
def assign_notification(
    payload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors can assign notifications"
        )

    valid_types = ["approved", "reschedule", "cancelled"]
    if payload.type not in valid_types:
        raise HTTPException(
            status_code=400,
            detail=f"Type must be: {valid_types}"
        )

    c = db.query(Consultation).filter(
        Consultation.id == payload.consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if c.doctor_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="This consultation is not yours"
        )

    meeting_link = None
    scheduled_at = None

    if payload.type == "approved":
        c.status = "confirmed"
        db.commit()
        meeting_link = f"https://{JITSI_DOMAIN}/{c.jitsi_room_id}"
        scheduled_at = c.scheduled_at
        message = (
            f"Your consultation has been approved by  {current_user.name}. "
            f"Scheduled at: {c.scheduled_at}. "
            f"Join here: {meeting_link}"
        )

    elif payload.type == "cancelled":
        c.status = "cancelled"
        db.commit()
        message = (
            f"Your consultation has been cancelled by {current_user.name}. "
            f"Please reschedule at your convenience."
        )

    elif payload.type == "reschedule":
        if not payload.scheduled_at:
            raise HTTPException(
                status_code=400,
                detail="scheduled_at required for reschedule"
            )
        c.scheduled_at = payload.scheduled_at
        c.status = "pending"
        db.commit()
        scheduled_at = payload.scheduled_at
        message = (
            f"Your consultation has been rescheduled by {current_user.name}. "
            f"New time: {payload.scheduled_at}. "
            f"Please confirm your availability."
        )

    notification = Notification(
        patient_id=c.patient_id,
        consultation_id=payload.consultation_id,
        type=payload.type,
        message=message,
        meeting_link=meeting_link,
        scheduled_at=scheduled_at
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)

    return {
        "success": True,
        "notification_id": notification.id,
        "type": payload.type,
        "patient_id": c.patient_id,
        "message": message,
        "meeting_link": meeting_link,
        "scheduled_at": str(scheduled_at) if scheduled_at else None
    }


# GET — Patient notifications
@router.get("/my")
def get_my_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notifications = db.query(Notification).filter(
        Notification.patient_id == current_user.id
    ).order_by(Notification.created_at.desc()).all()

    return {
        "total": len(notifications),
        "unread": sum(1 for n in notifications if not n.is_read),
        "notifications": [
            {
                "notification_id": n.id,
                #"id": n.id,
                "consultation_id": n.consultation_id,
                "type": n.type,
                "message": n.message,
                "meeting_link": n.meeting_link,
                "scheduled_at": str(n.scheduled_at) if n.scheduled_at else None,
                "is_read": n.is_read,
                "created_at": str(n.created_at)
            }
            for n in notifications
        ]
    }


# GET — Doctor notifications

@router.get("/doctor")
def get_doctor_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors can access this"
        )

    # Doctor notifications fetch 
    doctor_consultations = db.query(Consultation).filter(
        Consultation.doctor_id == current_user.id
    ).all()

    consultation_ids = [c.id for c in doctor_consultations]

    if not consultation_ids:
        return {
            "total": 0,
            "unread": 0,
            "notifications": []
        }

    notifications = db.query(Notification).filter(
        Notification.consultation_id.in_(consultation_ids),
        Notification.type == "new_request"
    ).order_by(Notification.created_at.desc()).all()

    result = []
    for n in notifications:
        consultation = db.query(Consultation).filter(
            Consultation.id == n.consultation_id
        ).first()

        patient_info = {}
        if consultation:
            from app.models.patient import Patient
            patient_user = db.query(User).filter(
                User.id == consultation.patient_id
            ).first()
            patient = db.query(Patient).filter(
                Patient.user_id == consultation.patient_id
            ).first()

            patient_info = {
                "patient_id": consultation.patient_id,
                "name": patient_user.name if patient_user else None,
                "email": patient_user.email if patient_user else None,
                "phone": patient.phone if patient else None,
                "gender": patient.gender if patient else None,
            }

        result.append({
            "notification_id": n.id,
            #"id": n.id,
            "consultation_id": n.consultation_id,
            "type": n.type,
            "message": n.message,
            "scheduled_at": str(n.scheduled_at) if n.scheduled_at else None,
            "is_read": n.is_read,
            "created_at": str(n.created_at),
            "patient": patient_info
        })

    return {
        "total": len(result),
        "unread": sum(1 for n in notifications if not n.is_read),
        "notifications": result
    }


# PUT — Mark single read (Patient)
@router.put("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    db.query(Notification).filter(
        Notification.patient_id == current_user.id,
        Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"success": True, "message": "All notifications marked as read"}


# PUT — Mark all read (Patient)
@router.put("/{notification_id}/read")
def mark_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    n = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.patient_id == current_user.id
    ).first()

    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")

    n.is_read = True
    db.commit()
    return {"success": True, "message": "Marked as read"}


# PUT — Doctor mark single read
@router.put("/doctor/{notification_id}/read")
def doctor_mark_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors allowed")

    # Doctor consultation then their notification
    n = db.query(Notification).filter(
        Notification.id == notification_id
    ).first()

    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")

    # Verify consultation belongs to doctor
    consultation = db.query(Consultation).filter(
        Consultation.id == n.consultation_id,
        Consultation.doctor_id == current_user.id
    ).first()

    if not consultation:
        raise HTTPException(status_code=403, detail="Access denied")

    n.is_read = True
    db.commit()
    return {"success": True, "message": "Marked as read"}


# ─────────────────────────────────────────
# PUT — Doctor mark ALL read
# ─────────────────────────────────────────
@router.put("/doctor/read-all")
def doctor_mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors allowed")

    # Doctor all consultations fetch 
    consultation_ids = [
        c.id for c in db.query(Consultation).filter(
            Consultation.doctor_id == current_user.id
        ).all()
    ]

    if not consultation_ids:
        return {"success": True, "message": "No notifications to mark"}

    updated = db.query(Notification).filter(
        Notification.consultation_id.in_(consultation_ids),
        Notification.is_read == False
    ).update({"is_read": True}, synchronize_session=False)

    db.commit()

    return {
        "success": True,
        "message": f"{updated} notifications marked as read"
    }


    # ─────────────────────────────────────────
# DELETE — Patient delete single notification
# ─────────────────────────────────────────
@router.delete("/{notification_id}")
def patient_delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    n = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.patient_id == current_user.id
    ).first()

    if not n:
        raise HTTPException(
            status_code=404,
            detail="Notification not found"
        )

    db.delete(n)
    db.commit()

    return {
        "success": True,
        "message": "Notification deleted"
    }



# ─────────────────────────────────────────
# DELETE — Docter delete single notification
# ─────────────────────────────────────────
@router.delete("/doctor/{notification_id}")
def doctor_delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors allowed"
        )

    n = db.query(Notification).filter(
        Notification.id == notification_id
    ).first()

    if not n:
        raise HTTPException(
            status_code=404,
            detail="Notification not found"
        )

    # Doctor consultation?
    consultation = db.query(Consultation).filter(
        Consultation.id == n.consultation_id,
        Consultation.doctor_id == current_user.id
    ).first()

    if not consultation:
        raise HTTPException(
            status_code=403,
            detail="Access denied"
        )

    db.delete(n)
    db.commit()

    return {
        "success": True,
        "message": "Notification deleted"
    }