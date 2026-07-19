# app/api/doctor_profile.py

import logging
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.doctor_profile import DoctorProfile
from app.services.s3_service import upload_branding_to_s3

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/doctor", tags=["Doctor Profile"])


# ─── Pydantic schema ─────────────────────────────────────────────────────────
class ProfileUpdateRequest(BaseModel):
    clinic_name:    Optional[str] = None
    clinic_address: Optional[str] = None
    accreditation:  Optional[str] = None
    credentials:    Optional[str] = None
    designation:    Optional[str] = None
    phone:          Optional[str] = None
    website:        Optional[str] = None
    email:          Optional[str] = None
    brand_color:    Optional[str] = None


# ─── GET /doctor/profile ─────────────────────────────────────────────────────
@router.get("/profile")
def get_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get the current doctor's clinic profile and branding."""
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can access this")

    profile = db.query(DoctorProfile).filter(
        DoctorProfile.user_id == current_user.id
    ).first()

    if not profile:
        # Return empty profile — doctor hasn't set it up yet
        return {
            "user_id": current_user.id,
            "doctor_name": current_user.name,
            "clinic_name": None,
            "clinic_address": None,
            "accreditation": None,
            "phone": None,
            "website": None,
            "email": None,
            "brand_color": None,
            "logo_url": None,
            "signature_url": None,
            "credentials": None,
            "designation": None,
            "profile_complete": False
        }

    from app.services.s3_service import hide_aws_details
    return {
        "user_id": current_user.id,
        "doctor_name": current_user.name,
        "clinic_name": profile.clinic_name,
        "clinic_address": profile.clinic_address,
        "accreditation": profile.accreditation,
        "phone": profile.phone,
        "website": profile.website,
        "email": profile.email,
        "brand_color": profile.brand_color,
        "logo_url": hide_aws_details(profile.logo_url) if profile.logo_url else None,
        "signature_url": hide_aws_details(profile.signature_url) if profile.signature_url else None,
        "credentials": profile.credentials,
        "designation": profile.designation,
        "profile_complete": bool(profile.clinic_name and profile.credentials)
    }


# ─── PUT /doctor/profile ─────────────────────────────────────────────────────
@router.put("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Save or update clinic info and doctor credentials."""
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can update profile")

    profile = db.query(DoctorProfile).filter(
        DoctorProfile.user_id == current_user.id
    ).first()

    if not profile:
        # Create for first time
        profile = DoctorProfile(user_id=current_user.id)
        db.add(profile)

    # Update only provided fields
    if payload.clinic_name    is not None: profile.clinic_name    = payload.clinic_name
    if payload.clinic_address is not None: profile.clinic_address = payload.clinic_address
    if payload.accreditation  is not None: profile.accreditation  = payload.accreditation
    if payload.credentials    is not None: profile.credentials    = payload.credentials
    if payload.designation    is not None: profile.designation    = payload.designation
    if payload.phone          is not None: profile.phone          = payload.phone
    if payload.website        is not None: profile.website        = payload.website
    if payload.email          is not None: profile.email          = payload.email
    if payload.brand_color    is not None: profile.brand_color    = payload.brand_color

    db.commit()
    db.refresh(profile)

    logger.info(f"[PROFILE] Updated for doctor_id={current_user.id}")

    return {
        "success": True,
        "message": "Profile updated successfully",
        "profile": {
            "clinic_name":    profile.clinic_name,
            "clinic_address": profile.clinic_address,
            "accreditation":  profile.accreditation,
            "credentials":    profile.credentials,
            "designation":    profile.designation,
            "phone":          profile.phone,
            "website":        profile.website,
            "email":          profile.email,
            "brand_color":    profile.brand_color,
        }
    }


# ─── POST /doctor/upload-logo ─────────────────────────────────────────────────
@router.post("/upload-logo")
async def upload_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload clinic/hospital logo → saves to S3 → stores URL in doctor_profiles."""
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can upload logo")

    # Validate image type
    allowed = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, WEBP images are allowed")

    file_bytes = await file.read()

    try:
        logo_url = upload_branding_to_s3(
            file_bytes=file_bytes,
            filename=file.filename or "logo.png",
            doctor_id=current_user.id,
            asset_type="logo"
        )
    except Exception as e:
        logger.error(f"[PROFILE-LOGO] S3 upload failed: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Logo upload failed")

    # Save URL to profile
    profile = db.query(DoctorProfile).filter(
        DoctorProfile.user_id == current_user.id
    ).first()

    if not profile:
        profile = DoctorProfile(user_id=current_user.id)
        db.add(profile)

    profile.logo_url = logo_url
    db.commit()

    logger.info(f"[PROFILE-LOGO] Saved for doctor_id={current_user.id}: {logo_url}")

    from app.services.s3_service import hide_aws_details
    return {
        "success": True,
        "message": "Logo uploaded successfully",
        "logo_url": hide_aws_details(logo_url)
    }


# ─── POST /doctor/upload-signature ───────────────────────────────────────────
@router.post("/upload-signature")
async def upload_signature(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload doctor signature image → saves to S3 → stores URL in doctor_profiles."""
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can upload signature")

    allowed = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, WEBP images are allowed")

    file_bytes = await file.read()

    try:
        sig_url = upload_branding_to_s3(
            file_bytes=file_bytes,
            filename=file.filename or "signature.png",
            doctor_id=current_user.id,
            asset_type="signature"
        )
    except Exception as e:
        logger.error(f"[PROFILE-SIG] S3 upload failed: {e}")
        raise HTTPException(status_code=500, detail="Signature upload failed")

    profile = db.query(DoctorProfile).filter(
        DoctorProfile.user_id == current_user.id
    ).first()

    if not profile:
        profile = DoctorProfile(user_id=current_user.id)
        db.add(profile)

    profile.signature_url = sig_url
    db.commit()

    logger.info(f"[PROFILE-SIG] Saved for doctor_id={current_user.id}: {sig_url}")

    from app.services.s3_service import hide_aws_details
    return {
        "success": True,
        "message": "Signature uploaded successfully",
        "signature_url": hide_aws_details(sig_url)
    }


# ─── GET /doctor/report-config ────────────────────────────────────────────────
@router.get("/report-config")
def get_report_config(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Single convenience endpoint for the frontend report creation screen.
    Returns clinic branding + doctor info + all available report templates
    in one call — no need to hit 3 separate APIs.
    """
    from app.models.builder_template import BuilderTemplate

    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can access report config")

    profile = db.query(DoctorProfile).filter(
        DoctorProfile.user_id == current_user.id
    ).first()

    # ── Active templates: doctor's own + global (doctor_id is NULL) ──
    templates = db.query(BuilderTemplate).filter(
        BuilderTemplate.is_active == True,
        (BuilderTemplate.doctor_id == current_user.id) |
        (BuilderTemplate.doctor_id == None)
    ).order_by(BuilderTemplate.id).all()

    template_list = [
        {
            "id":            t.id,
            "study_key":     t.study_key,
            "study_title":   t.study_title,
            "is_global":     t.doctor_id is None,
            "sections":      t.sections_schema or []
        }
        for t in templates
    ]

    from app.services.s3_service import hide_aws_details
    return {
        "clinic": {
            "clinic_name":    profile.clinic_name    if profile else None,
            "clinic_address": profile.clinic_address if profile else None,
            "accreditation":  profile.accreditation  if profile else None,
            "phone":          profile.phone          if profile else None,
            "website":        profile.website        if profile else None,
            "email":          profile.email          if profile else None,
            "brand_color":    profile.brand_color    if profile else "#8B0000",
            "logo_url":       hide_aws_details(profile.logo_url) if profile and profile.logo_url else None,
        },
        "doctor": {
            "name":          current_user.name,
            "credentials":   profile.credentials if profile else None,
            "designation":   profile.designation if profile else None,
            "signature_url": hide_aws_details(profile.signature_url) if profile and profile.signature_url else None,
        },
        "templates":         template_list,
        "total_templates":   len(template_list),
    }
