# app/models/builder_template.py

from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.sql import func
from app.core.database import Base


class BuilderTemplate(Base):
    __tablename__ = "builder_templates"

    id              = Column(Integer, primary_key=True)
    # doctor_id = NULL  → Global template (created by Admin, visible to all)
    # doctor_id = value → Doctor's own custom/cloned template
    doctor_id       = Column(Integer, ForeignKey("users.id"), nullable=True)
    study_key       = Column(String(100), nullable=False)   # e.g. "usg_abdomen"
    study_title     = Column(String(255), nullable=False)   # e.g. "USG Abdomen Report"
    sections_schema = Column(JSON, nullable=False, default=list)
    # sections_schema example:
    # [
    #   {"id": "s1", "title": "Technique",    "order": 1, "required": True},
    #   {"id": "s2", "title": "Right Kidney", "order": 2, "required": True},
    #   {"id": "s3", "title": "Impression",   "order": 3, "required": True}
    # ]
    is_active       = Column(Boolean, default=True)
    docx_s3_key     = Column(String(255), nullable=True) # S3 key for the pre-generated template DOCX
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
