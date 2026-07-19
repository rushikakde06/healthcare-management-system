# app/models/consultation_summary.py
from sqlalchemy import Column, Integer, Text, ForeignKey, DateTime, JSON, String
from sqlalchemy.sql import func
from app.core.database import Base


class ConsultationSummary(Base):
    """
    AI-generated clinical summary for a completed consultation.

    Purpose-built for general consultations — PatientReport is colonoscopy-shaped
    and cannot represent these sections. Doctors edit these fields before saving,
    so every column is nullable and free-text.
    """

    __tablename__ = "consultation_summaries"

    id = Column(Integer, primary_key=True)
    consultation_id = Column(Integer, ForeignKey("consultations.id"), nullable=False)

    chief_complaint = Column(Text)
    history = Column(Text)
    observations = Column(Text)
    diagnosis = Column(Text)
    recommendations = Column(Text)
    follow_up = Column(Text)
    doctor_notes = Column(Text)

    summary = Column(Text)
    vitals = Column(JSON, default=dict)

    # "ai" until a doctor saves an edit, then "edited".
    source = Column(String(20), default="ai")
    confidence_score = Column(String(10))

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
