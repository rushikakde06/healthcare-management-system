# app/models/report_draft.py

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON, Text
from sqlalchemy.sql import func
from app.core.database import Base


class ReportDraft(Base):
    __tablename__ = "report_drafts"

    id              = Column(Integer, primary_key=True)
    consultation_id = Column(Integer, ForeignKey("consultations.id"), nullable=False)
    doctor_id       = Column(Integer, ForeignKey("users.id"), nullable=False)
    template_id     = Column(Integer, ForeignKey("builder_templates.id"), nullable=False)
    sections_data   = Column(JSON, nullable=False, default=dict)
    # sections_data example:
    # {
    #   "s1": "High-resolution transabdominal ultrasound using 5-2 MHz transducer.",
    #   "s2": "Normal size 11.2 cm, shape and position.",
    #   "s3": "Normal sonographic examination."
    # }
    status          = Column(String(20), default="draft")  # "draft" | "finalized"
    pdf_url         = Column(Text, nullable=True)          # S3 URL — set after finalization
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    finalized_at    = Column(DateTime(timezone=True), nullable=True)
