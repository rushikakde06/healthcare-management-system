# app/api/report_template.py
import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import Optional

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.report_template import ReportTemplate
from app.models.user import User

router = APIRouter(prefix="/report-templates", tags=["Report Templates"])

VALID_TYPES = [
    "General Consultation",
    "Cardiology",
    "Dermatology",
    "Follow-Up",
    "Pediatric",
    "Neurology"
]

TEMPLATE_DIR = "/app/templates/custom"


# ─── CREATE ───
@router.post("/")
async def create_template(
    name: str = Form(...),
    template_type: str = Form(...),
    description: str = Form(""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Only admin allowed")

    if template_type not in VALID_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"template_type must be: {VALID_TYPES}"
        )

    if not file.filename.endswith(".docx"):
        raise HTTPException(status_code=400, detail="Only .docx files allowed")

    # ── Server pe save karo — NO S3 ──
    os.makedirs(TEMPLATE_DIR, exist_ok=True)
    safe_name = file.filename.replace(" ", "_")
    file_path = os.path.join(TEMPLATE_DIR, safe_name)

    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    template = ReportTemplate(
        name=name,
        template_type=template_type,
        description=description,
        file_path=file_path,
        s3_url=None,       # ← S3 nahi
        created_by=current_user.id
    )
    db.add(template)
    db.commit()
    db.refresh(template)

    return {
        "success": True,
        "template_id": template.id,
        "name": template.name,
        "template_type": template.template_type,
        "file_path": template.file_path
    }


# ─── LIST ───
@router.get("/")
def list_templates(
    template_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ReportTemplate).filter(
        ReportTemplate.is_active == True
    )
    if template_type:
        query = query.filter(
            ReportTemplate.template_type == template_type
        )

    templates = query.order_by(ReportTemplate.created_at.desc()).all()

    return {
        "total": len(templates),
        "templates": [
            {
                "template_id": t.id,
                "name": t.name,
                "template_type": t.template_type,
                "description": t.description,
                "is_active": t.is_active,
                "created_at": str(t.created_at)
            }
            for t in templates
        ]
    }


# ─── GET SINGLE ───
@router.get("/{template_id}")
def get_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    template = db.query(ReportTemplate).filter(
        ReportTemplate.id == template_id,
        ReportTemplate.is_active == True
    ).first()

    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    return {
        "template_id": template.id,
        "name": template.name,
        "template_type": template.template_type,
        "description": template.description,
        "file_path": template.file_path,
        "is_active": template.is_active
    }


# ─── UPDATE ───
@router.put("/{template_id}")
async def update_template(
    template_id: int,
    name: Optional[str] = Form(None),
    template_type: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    is_active: Optional[bool] = Form(None),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Only admin allowed")

    template = db.query(ReportTemplate).filter(
        ReportTemplate.id == template_id
    ).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    if name:
        template.name = name
    if template_type:
        if template_type not in VALID_TYPES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid type: {VALID_TYPES}"
            )
        template.template_type = template_type
    if description is not None:
        template.description = description
    if is_active is not None:
        template.is_active = is_active

    # New file upload — server pe save
    if file and file.filename.endswith(".docx"):
        content = await file.read()
        safe_name = file.filename.replace(" ", "_")
        file_path = os.path.join(TEMPLATE_DIR, safe_name)
        with open(file_path, "wb") as f:
            f.write(content)
        template.file_path = file_path
        template.s3_url = None  # ← S3 nahi

    db.commit()
    return {"success": True, "template_id": template_id}


# ─── DELETE ───
@router.delete("/{template_id}")
def delete_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Only admin allowed")

    template = db.query(ReportTemplate).filter(
        ReportTemplate.id == template_id
    ).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    template.is_active = False
    db.commit()
    return {"success": True, "message": "Template deactivated"}