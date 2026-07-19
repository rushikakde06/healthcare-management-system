# app/models/patient_report.py
from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime
from sqlalchemy.sql import func
from app.core.database import Base

class PatientReport(Base):
    __tablename__ = "patient_reports"

    id = Column(Integer, primary_key=True)
    consultation_id = Column(Integer, ForeignKey("consultations.id"))
    
    # Header
    patient_id_ref   = Column(String(50))
    age              = Column(String(20))    # ← ADD
    gender           = Column(String(10))    # ← ADD
    registration_no  = Column(String(50))
    study            = Column(String(100), default="COLONOSCOPY")
    examined_by      = Column(String(100))
    hospital_id      = Column(String(100))
    
    # Procedure
    indication       = Column(Text)
    scope            = Column(String(100))
    sedation         = Column(String(100), default="Nil")
    extent_exam      = Column(String(100))
    
    # Findings
    dre              = Column(Text)
    terminal_ileum   = Column(Text)
    cecum            = Column(Text)
    ic_valve         = Column(Text)
    ascending_colon  = Column(Text)
    transverse_colon = Column(Text)
    descending_colon = Column(Text)   # ← ADD
    sigmoid_colon    = Column(Text)
    rectum           = Column(Text)   # ← ADD
    limitations      = Column(Text)
    
    # Conclusion
    impression       = Column(Text)
    
    created_by       = Column(Integer, ForeignKey("users.id"))
    created_at       = Column(DateTime(timezone=True), server_default=func.now())
    updated_at       = Column(DateTime(timezone=True), onupdate=func.now())