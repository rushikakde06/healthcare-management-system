# app/api/template_builder.py

import io
import logging
import uuid as _uuid
from datetime import datetime

from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import requests
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, List

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.builder_template import BuilderTemplate
from app.models.doctor_profile import DoctorProfile

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/templates", tags=["Template Builder"])


# ─── Pydantic schemas ─────────────────────────────────────────────────────────
class SectionSchema(BaseModel):
    id: str
    title: str
    order: int
    required: bool = True


class TemplateCreateRequest(BaseModel):
    study_key:       str
    study_title:     str
    sections_schema: List[dict]


class TemplateUpdateRequest(BaseModel):
    study_title:     Optional[str]        = None
    sections_schema: Optional[List[dict]] = None


# ─── helper: access check ────────────────────────────────────────────────────
def _check_read_access(template: BuilderTemplate, current_user: User):
    """Raise 403 if the user is not allowed to read this template."""
    if current_user.role == "ADMIN":
        return  # admins see everything
    # Doctors see global templates + their own
    if template.doctor_id is not None and template.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")


def _can_edit(template: BuilderTemplate, current_user: User) -> bool:
    if current_user.role == "ADMIN":
        return template.doctor_id is None      # admins edit only global
    return template.doctor_id == current_user.id   # doctors edit only own


def _can_delete(template: BuilderTemplate, current_user: User) -> bool:
    return _can_edit(template, current_user)


# ─── GET /templates ───────────────────────────────────────────────────────────
@router.get("")
def get_templates(
    search: Optional[str] = Query(None, description="Filter by title or study_key"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns templates visible to the current user with UI-ready fields.
    Supports optional ?search= filtering by title or study_key.
    - ADMIN : all global templates (doctor_id = NULL)
    - DOCTOR: all global templates + their own custom templates
    """
    if current_user.role == "ADMIN":
        query = db.query(BuilderTemplate).filter(
            BuilderTemplate.is_active == True,
            BuilderTemplate.doctor_id == None
        )
    else:
        query = db.query(BuilderTemplate).filter(
            BuilderTemplate.is_active == True,
            (BuilderTemplate.doctor_id == None) |
            (BuilderTemplate.doctor_id == current_user.id)
        )

    templates = query.order_by(
        BuilderTemplate.doctor_id.nullsfirst(),
        BuilderTemplate.created_at
    ).all()

    # Optional search filter (post-query for JSONB compatibility)
    if search:
        s = search.lower()
        templates = [
            t for t in templates
            if s in t.study_title.lower() or s in t.study_key.lower()
        ]

    return {
        "total": len(templates),
        "templates": [
            {
                "id":             t.id,
                "study_key":      t.study_key,
                "study_title":    t.study_title,
                "sections_count": len(t.sections_schema or []),
                "is_global":      t.doctor_id is None,
                "owner_id":       t.doctor_id,
                "can_edit":       _can_edit(t, current_user),
                "can_delete":     _can_delete(t, current_user),
                "created_at":     str(t.created_at)
            }
            for t in templates
        ]
    }


# ─── GET /templates/{id} ─────────────────────────────────────────────────────
@router.get("/{template_id}")
def get_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns a single template by ID with its full sections_schema.
    Used by the frontend when the doctor clicks a template card or 'Sections >'.
    """
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == template_id,
        BuilderTemplate.is_active == True
    ).first()

    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    _check_read_access(template, current_user)

    sorted_sections = sorted(
        template.sections_schema or [],
        key=lambda s: s.get("order", 0)
    )

    return {
        "id":              template.id,
        "study_key":       template.study_key,
        "study_title":     template.study_title,
        "sections_schema": sorted_sections,
        "sections_count":  len(sorted_sections),
        "is_global":       template.doctor_id is None,
        "owner_id":        template.doctor_id,
        "can_edit":        _can_edit(template, current_user),
        "can_delete":      _can_delete(template, current_user),
        "created_at":      str(template.created_at)
    }


# (Removed generative DOCX logic per user request - S3 only)

# ─── GET /templates/{id}/download ────────────────────────────────────────────
@router.get("/{template_id}/download")
def download_template_docx(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Streams the pre-generated blank DOCX template directly from S3.
    Hides the S3 URL completely.
    """
    from app.services.s3_service import get_s3_object_stream

    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == template_id,
        BuilderTemplate.is_active == True
    ).first()

    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    _check_read_access(template, current_user)

    if not template.docx_s3_key:
        raise HTTPException(
            status_code=404, 
            detail="No original DOCX template has been uploaded for this template."
        )

    try:
        s3_stream = get_s3_object_stream(template.docx_s3_key)
    except Exception as e:
        logger.error(f"[TEMPLATE-DOCX] S3 fetch failed: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Could not download template document")

    safe_filename = template.study_title.replace(" ", "_").replace("/", "-")
    filename = f"{safe_filename}.docx"

    logger.info(
        f"[TEMPLATE-DOCX] Streamed download for template_id={template_id} "
        f"by user_id={current_user.id}"
    )

    return StreamingResponse(
        content=s3_stream,
        media_type=(
            "application/vnd.openxmlformats-officedocument"
            ".wordprocessingml.document"
        ),
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"'
        }
    )


# ─── POST /templates ──────────────────────────────────────────────────────────
@router.post("")
def create_template(
    payload: TemplateCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new template.
    - ADMIN  → creates a Global template (doctor_id = NULL)
    - DOCTOR → creates their own private template (doctor_id = current_user.id)
    """
    if current_user.role not in ("ADMIN", "DOCTOR"):
        raise HTTPException(status_code=403, detail="Access denied")

    # Assign auto-generated IDs to sections that don't have one
    sections = []
    for i, section in enumerate(payload.sections_schema):
        if not section.get("id"):
            section["id"] = _uuid.uuid4().hex[:8]
        if "order" not in section:
            section["order"] = i + 1
        sections.append(section)

    template = BuilderTemplate(
        doctor_id       = None if current_user.role == "ADMIN" else current_user.id,
        study_key       = payload.study_key.lower().replace(" ", "_"),
        study_title     = payload.study_title,
        sections_schema = sections,
        is_active       = True
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    logger.info(f"[TEMPLATE] Created id={template.id} by user_id={current_user.id}")

    return {
        "success":        True,
        "message":        "Template created successfully",
        "template_id":    template.id,
        "study_key":      template.study_key,
        "study_title":    template.study_title,
        "sections_count": len(template.sections_schema),
        "is_global":      template.doctor_id is None
    }


# ─── PUT /templates/{id} ─────────────────────────────────────────────────────
@router.put("/{template_id}")
def update_template(
    template_id: int,
    payload: TemplateUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update template sections or title. Only owner can update."""
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == template_id,
        BuilderTemplate.is_active == True
    ).first()

    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    if not _can_edit(template, current_user):
        raise HTTPException(status_code=403, detail="You can only edit your own templates")

    if payload.study_title     is not None: template.study_title     = payload.study_title
    if payload.sections_schema is not None: template.sections_schema = payload.sections_schema

    db.commit()
    db.refresh(template)
    logger.info(f"[TEMPLATE] Updated id={template_id} by user_id={current_user.id}")

    return {
        "success":         True,
        "message":         "Template updated successfully",
        "template_id":     template.id,
        "study_title":     template.study_title,
        "sections_schema": template.sections_schema
    }


# ─── DELETE /templates/{id} ──────────────────────────────────────────────────
@router.delete("/{template_id}")
def delete_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Soft delete a template (sets is_active = False). Only owner can delete."""
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == template_id,
        BuilderTemplate.is_active == True
    ).first()

    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    if not _can_delete(template, current_user):
        raise HTTPException(status_code=403, detail="You can only delete your own templates")

    template.is_active = False
    db.commit()

    logger.info(f"[TEMPLATE] Soft-deleted id={template_id} by user_id={current_user.id}")

    return {"success": True, "message": "Template deleted successfully"}


# ─── POST /templates/{id}/clone ──────────────────────────────────────────────
@router.post("/{template_id}/clone")
def clone_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Doctor clones a global template as their own custom copy.
    The clone becomes the doctor's private template (doctor_id = current_user.id).
    """
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can clone templates")

    source = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == template_id,
        BuilderTemplate.is_active == True
    ).first()

    if not source:
        raise HTTPException(status_code=404, detail="Template not found")

    _check_read_access(source, current_user)

    cloned_sections = [
        {**section, "id": _uuid.uuid4().hex[:8]}
        for section in source.sections_schema
    ]

    clone = BuilderTemplate(
        doctor_id       = current_user.id,
        study_key       = source.study_key,
        study_title     = f"{source.study_title} (My Copy)",
        sections_schema = cloned_sections,
        is_active       = True
    )
    db.add(clone)
    db.commit()
    db.refresh(clone)
    logger.info(
        f"[TEMPLATE] Cloned id={source.id} → new id={clone.id} "
        f"for doctor_id={current_user.id}"
    )

    return {
        "success":         True,
        "message":         "Template cloned successfully. You can now customize it.",
        "new_template_id": clone.id,
        "study_title":     clone.study_title,
        "sections_schema": clone.sections_schema
    }
