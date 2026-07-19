from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.schemas.patient import PatientRegisterRequest
from app.core.database import get_db
from app.core.security import hash_password
from app.core.dependencies import get_current_user, require_admin
from app.models.user import User
from app.models.patient import Patient
from app.models.consultation import Consultation

router = APIRouter(prefix="/patients", tags=["Patients"])


# ─────────────────────────────────────────
# POST — Register
# ─────────────────────────────────────────
@router.post("/register")
def register_patient(
    payload: PatientRegisterRequest,
    db: Session = Depends(get_db)
):
    existing_user = db.query(User).filter(
        User.email == payload.email
    ).first()

    if existing_user:
        raise HTTPException(status_code=400, detail="Email already exists")

    user = User(
        name=payload.name,
        email=payload.email,
        password=hash_password(payload.password),
        role="PATIENT"
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    patient = Patient(
        user_id=user.id,
        phone=payload.phone,
        gender=payload.gender,
        abha_number=payload.abha_number,
        consultation_role="telehealth" 
    )
    db.add(patient)
    db.commit()

    return {"message": "Patient registered successfully"}


# ─────────────────────────────────────────
# GET — All patients (Admin only)
# ─────────────────────────────────────────
@router.get("/")
def get_all_patients(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    patients = db.query(Patient).join(User).filter(
        User.is_active == True
    ).all()

    return {
        "total": len(patients),
        "patients": [
            {
                "patient_id": p.user_id,
                "name": db.query(User).filter(User.id == p.user_id).first().name,
                "email": db.query(User).filter(User.id == p.user_id).first().email,
                "phone": p.phone,
                "gender": p.gender,
                "abha_number": p.abha_number,
                "consultation_role": p.consultation_role, 
                "created_at": str(
                    db.query(User).filter(User.id == p.user_id).first().created_at
                )
            }
            for p in patients
        ]
    }



# ─────────────────────────────────────────
# GET — All patients full detail (Doctor login)
# ─────────────────────────────────────────
@router.get("/all")
def get_all_my_patients_full(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors can access this"
        )

    # Doctor ke sab consultations
    consultations = db.query(Consultation).filter(
        Consultation.doctor_id == current_user.id
    ).all()

    patient_ids = list(set([c.patient_id for c in consultations]))

    if not patient_ids:
        return {
            "doctor_id": current_user.id,
            "doctor_name": current_user.name,
            "total": 0,
            "patients": []
        }

    result = []
    for pid in patient_ids:
        user = db.query(User).filter(
            User.id == pid,
            User.is_active == True,
            User.role == "PATIENT"  # ← ADD THIS
        ).first()

        if not user:
            continue

        patient = db.query(Patient).filter(
            Patient.user_id == pid
        ).first()

        patient_consultations = db.query(Consultation).filter(
            Consultation.patient_id == pid,
            Consultation.doctor_id == current_user.id
        ).order_by(Consultation.scheduled_at.desc()).all()

        result.append({
            "patient_id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": patient.phone if patient else None,
            "gender": patient.gender if patient else None,
            "abha_number": patient.abha_number if patient else None,
            "consultation_role": patient.consultation_role if patient else None,  
            "is_active": user.is_active,
            "created_at": str(user.created_at),
            "total_consultations": len(patient_consultations),
            "consultations": [
                {
                    "consultation_id": c.id,
                    "scheduled_at": str(c.scheduled_at),
                    "status": c.status,
                    "notes": c.notes,
                    "jitsi_room_id": c.jitsi_room_id
                }
                for c in patient_consultations
            ]
        })

    return {
        "doctor_id": current_user.id,
        "doctor_name": current_user.name,
        "total": len(result),
        "patients": result
    }

# ─────────────────────────────────────────
# GET — My patients (Doctor login)
# patient_id optional
# ─────────────────────────────────────────
@router.get("/my-patients")
def get_my_patients(
    patient_id: Optional[int] = Query(
        default=None,
        description="Patient ID"
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(
            status_code=403,
            detail="Only doctors can access this"
        )

    # Doctor ke sab consultations se patient IDs lo
    consultations = db.query(Consultation).filter(
        Consultation.doctor_id == current_user.id
    ).all()

    patient_ids = list(set([c.patient_id for c in consultations]))

    if not patient_ids:
        return {
            "doctor_id": current_user.id,
            "total": 0,
            "patients": []
        }

    # ── SINGLE PATIENT by patient_id ──
    if patient_id:
        if patient_id not in patient_ids:
            raise HTTPException(
                status_code=404,
                detail="Patient not found in your consultations"
            )

        user = db.query(User).filter(
            User.id == patient_id,
            User.role == "PATIENT"
        ).first()

        if not user:
            raise HTTPException(status_code=404, detail="Patient not found")

        patient = db.query(Patient).filter(
            Patient.user_id == patient_id
        ).first()

        patient_consultations = db.query(Consultation).filter(
            Consultation.patient_id == patient_id,
            Consultation.doctor_id == current_user.id
        ).order_by(Consultation.scheduled_at.desc()).all()

        return {
            "doctor_id": current_user.id,
            "patient": {
                "patient_id": user.id,
                "name": user.name,
                "email": user.email,
                "phone": patient.phone if patient else None,
                "gender": patient.gender if patient else None,
                "abha_number": patient.abha_number if patient else None,
                "consultation_role": patient.consultation_role if patient else None, 
                "is_active": user.is_active,
                "created_at": str(user.created_at),
                "total_consultations": len(patient_consultations),
                "consultations": [
                    {
                        "consultation_id": c.id,
                        "scheduled_at": str(c.scheduled_at),
                        "status": c.status,
                        "notes": c.notes,
                        "jitsi_room_id": c.jitsi_room_id
                    }
                    for c in patient_consultations
                ]
            }
        }

    # ── ALL PATIENTS of this doctor ──
    patients = db.query(Patient).join(User).filter(
        Patient.user_id.in_(patient_ids),
        User.is_active == True,
        User.role == "PATIENT"  # ← ADD THIS
    ).all()

    result = []
    for p in patients:
        user = db.query(User).filter(User.id == p.user_id).first()

        patient_consultations = db.query(Consultation).filter(
            Consultation.patient_id == p.user_id,
            Consultation.doctor_id == current_user.id
        ).order_by(Consultation.scheduled_at.desc()).all()

        result.append({
            "patient_id": p.user_id,
            "name": user.name,
            "email": user.email,
            "phone": p.phone,
            "gender": p.gender,
            "abha_number": p.abha_number,
            "consultation_role": p.consultation_role,  
            "created_at": str(user.created_at),
            "total_consultations": len(patient_consultations),
            "consultations": [
                {
                    "consultation_id": c.id,
                    "scheduled_at": str(c.scheduled_at),
                    "status": c.status,
                    "notes": c.notes,
                    "jitsi_room_id": c.jitsi_room_id
                }
                for c in patient_consultations
            ]
        })

    return {
        "doctor_id": current_user.id,
        "total": len(result),
        "patients": result
    }