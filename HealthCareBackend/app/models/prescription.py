from sqlalchemy import Column, Integer, Text, ForeignKey, Boolean, JSON
from sqlalchemy import DateTime
from sqlalchemy.sql import func
from app.core.database import Base


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(Integer, primary_key=True)
    consultation_id = Column(Integer, ForeignKey("consultations.id"))
    doctor_id = Column(Integer, ForeignKey("users.id"))
    patient_id = Column(Integer, ForeignKey("users.id"))
    diagnosis = Column(Text, nullable=False)
    medicines = Column(JSON, nullable=False)
    notes = Column(Text, nullable=True)
    investigations = Column(JSON, nullable=True)
    reference_nutritionist = Column(Boolean, default=False)
    reference_physiotherapist = Column(Boolean, default=False)
    reference_other = Column(Text, nullable=True)
    follow_up_date = Column(Text, nullable=True)
    is_ai_draft = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())