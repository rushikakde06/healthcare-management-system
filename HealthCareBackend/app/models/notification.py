from sqlalchemy import Column, Integer, String, Boolean, Text, ForeignKey, DateTime
from sqlalchemy.sql import func
from app.core.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=True)  # to patient 
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=True)   # ← ADD doctor 
    consultation_id = Column(Integer, ForeignKey("consultations.id"))
    type = Column(String(50))
    message = Column(Text, nullable=False)
    meeting_link = Column(String(255), nullable=True)
    scheduled_at = Column(DateTime, nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())