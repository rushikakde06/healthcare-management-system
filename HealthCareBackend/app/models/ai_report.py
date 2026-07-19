from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime, JSON
from sqlalchemy.sql import func
from app.core.database import Base


class AIReport(Base):
    __tablename__ = "ai_reports"

    id                   = Column(Integer, primary_key=True)
    consultation_id      = Column(Integer, ForeignKey("consultations.id"))
    doctor_id            = Column(Integer, ForeignKey("users.id"))
    patient_id           = Column(Integer, ForeignKey("users.id"))
    template_id          = Column(Integer, ForeignKey("patient_reports.id"), nullable=True)
    diagnosis_summary    = Column(Text)
    clinical_findings    = Column(Text)
    treatment_notes      = Column(Text)
    recommendations      = Column(Text)
    medications          = Column(JSON, default=[])
    followup             = Column(Text)
    consultation_summary = Column(Text)
    additional_notes     = Column(Text)
    patient_name         = Column(String(100))
    patient_age          = Column(String(20))
    patient_gender       = Column(String(20))
    chief_complaint      = Column(Text)
    status               = Column(String(20), default="draft")
    pdf_path             = Column(String(500))
    version              = Column(Integer, default=1)
    raw_transcript       = Column(Text)
    created_at           = Column(DateTime(timezone=True), server_default=func.now())
    updated_at           = Column(DateTime(timezone=True), onupdate=func.now())
    finalized_at         = Column(DateTime(timezone=True))


class ReportImage(Base):
    __tablename__ = "report_images"

    id          = Column(Integer, primary_key=True)
    report_id   = Column(Integer, ForeignKey("patient_reports.id"))  # ← ai_reports → patient_reports
    doctor_id   = Column(Integer, ForeignKey("users.id"))
    slot_number = Column(Integer)
    file_path   = Column(String(500))
    caption     = Column(String(200))
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())