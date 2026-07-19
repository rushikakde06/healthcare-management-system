# app/api/admin.py
import secrets
import string
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from fastapi import UploadFile, File
import shutil

from app.schemas.doctor import CreateDoctorRequest
from app.core.database import get_db
from app.core.dependencies import require_admin, get_current_user
from app.core.security import hash_password
from app.models.user import User
from app.models.doctor import Doctor
from app.services.email_service import send_doctor_welcome_email

router = APIRouter(prefix="/admin", tags=["Admin"])


def generate_password(length: int = 10) -> str:
    """Strong random password generate """
    chars = string.ascii_letters + string.digits + "!@#$%"
    return ''.join(secrets.choice(chars) for _ in range(length))


# ─── POST — Doctor create ───
@router.post("/doctors")
def create_doctor(
    payload: CreateDoctorRequest,
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    existing_user = db.query(User).filter(
        User.email == payload.email
    ).first()

    if existing_user:
        raise HTTPException(status_code=400, detail="Email already exists")

    # ── Auto password generate ──
    raw_password = generate_password()

    user = User(
        name=payload.name,
        email=payload.email,
        password=hash_password(raw_password),
        role="DOCTOR"
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    doctor = Doctor(
        user_id=user.id,
        specialization=payload.specialization,
        license_number=payload.license_number,
        experience=payload.experience,
        city=payload.city,
        location=payload.location,
        role=payload.role,
        is_available=payload.is_available,
        available_days=payload.available_days,
        available_from=payload.available_from,
        available_to=payload.available_to,
        
    )
    db.add(doctor)
    db.commit()

    # ── Welcome email ──
    email_sent = send_doctor_welcome_email(
        doctor_email=payload.email,
        doctor_name=payload.name,
        password=raw_password
    )

    return {
        "success": True,
        "doctor_id": user.id,
        "name": user.name,
        "email": user.email,
        "email_sent": email_sent,
        "message": (
            "Doctor created and welcome email sent ✅"
            if email_sent else
            "Doctor created but email failed ⚠️"
        )
    }


# ─── GET — All doctors ───
@router.get("/doctors")
def get_all_doctors(
    role: Optional[str] = Query(
        default=None,
        description="Filter by role"
    ),
    specialization: Optional[str] = Query(
        default=None,
        description="Filter by specialization"
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    valid_roles = ["telehealth", "online consultation"]

    if role and role not in valid_roles:
        raise HTTPException(
            status_code=400,
            detail=f"Role must be one of: {valid_roles}"
        )

    query = db.query(Doctor).join(User).filter(
        User.is_active == True
    )

    # Role filter
    if role:
        query = query.filter(
            Doctor.role.ilike(role)
        )

    # Specialization filter
    if specialization:
        query = query.filter(
            Doctor.specialization.ilike(f"%{specialization}%")
        )

    doctors = query.all()

    result = []

    for d in doctors:
        user = db.query(User).filter(
            User.id == d.user_id
        ).first()

        result.append({
            "doctor_id": d.user_id,
            "name": user.name if user else None,
            "email": user.email if user else None,
            "specialization": d.specialization,
            "license_number": d.license_number,
            "experience": d.experience,
            "city": d.city,
            "location": d.location,
            "role": d.role,
            "is_available": d.is_available,
            "available_days": d.available_days,
            "available_from": d.available_from,
            "available_to": d.available_to,
            "profile_image_url": d.profile_image_url  
        })

    return {
        "total": len(result),
        "filter_role": role if role else "all",
        "filter_specialization": specialization if specialization else "all",
        "doctors": result
    }



@router.post("/doctors/{doctor_id}/image")
async def upload_doctor_image(
    doctor_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    doctor = db.query(Doctor).filter(
        Doctor.user_id == doctor_id
    ).first()

    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    # File save karo
    ext = file.filename.split(".")[-1]
    filename = f"Doctor_{doctor_id}.{ext}"
    save_path = f"app/static/doctors/{filename}"

    with open(save_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    # DB update karo
    image_url = f"/static/doctors/{filename}"
    doctor.profile_image_url = image_url
    db.commit()

    return {
        "success": True,
        "doctor_id": doctor_id,
        "profile_image_url": image_url,
        "full_url": f"http://localhost:9412{image_url}"
    }
