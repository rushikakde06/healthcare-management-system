from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.schemas.auth import LoginRequest
from app.core.database import get_db
from app.models.user import User
from app.core.security import verify_password, create_access_token
from app.core.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login")
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(
        User.email == payload.email
    ).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid credentials"
        )

    is_valid = verify_password(payload.password, user.password)

    if not is_valid:
        raise HTTPException(
            status_code=401,
            detail="Invalid credentials"
        )

    # Role verify 
    if payload.role:
        if user.role.upper() != payload.role.upper():
            raise HTTPException(
                status_code=403,
                detail=f"You are not a {payload.role}. Your role is {user.role}"
            )

    token = create_access_token({
        "user_id": user.id,
        "role": user.role
    })

    # According the role fetch the data
    response_data = {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role,
        "user_id": user.id,
        "name": user.name,
        "email": user.email,
    }

    # ADMIN extra data
    if user.role == "ADMIN":
        response_data["dashboard"] = "admin"
        response_data["permissions"] = [
            "create_doctor",
            "view_all",
            "manage_users"
        ]

    # DOCTOR extra data
    elif user.role == "DOCTOR":
        from app.models.doctor import Doctor
        doctor = db.query(Doctor).filter(
            Doctor.user_id == user.id
        ).first()

        response_data["dashboard"] = "doctor"
        response_data["doctor_info"] = {
            "specialization": doctor.specialization if doctor else None,
            "license_number": doctor.license_number if doctor else None,
            "experience": doctor.experience if doctor else None,
            "city": doctor.city if doctor else None,
            "is_available": doctor.is_available if doctor else None,
            "available_from": doctor.available_from if doctor else None,
            "available_to": doctor.available_to if doctor else None,
        }

    # PATIENT extra data
    elif user.role == "PATIENT":
        from app.models.patient import Patient
        patient = db.query(Patient).filter(
            Patient.user_id == user.id
        ).first()

        response_data["dashboard"] = "patient"
        response_data["patient_info"] = {
            "phone": patient.phone if patient else None,
            "gender": patient.gender if patient else None,
        }

    return response_data


@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user)):
    return {"message": "Logged out successfully", "user_id": current_user.id}