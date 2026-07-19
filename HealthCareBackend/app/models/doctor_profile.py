# app/models/doctor_profile.py

from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func
from app.core.database import Base


class DoctorProfile(Base):
    __tablename__ = "doctor_profiles"

    id            = Column(Integer, primary_key=True)
    user_id       = Column(Integer, unique=True, nullable=False)  # FK → users.id (no ORM rel, keep it simple)
    clinic_name   = Column(String(255), nullable=True)
    clinic_address= Column(Text, nullable=True)
    accreditation = Column(Text, nullable=True)
    logo_url      = Column(Text, nullable=True)       # S3 public URL
    signature_url = Column(Text, nullable=True)       # S3 public URL
    credentials   = Column(String(255), nullable=True)  # e.g. "MD, FACP"
    designation   = Column(String(255), nullable=True)  # e.g. "Senior Radiologist"
    brand_color   = Column(String(20), nullable=True, default="#8B0000")  # Clinic brand colour for PDF header
    phone         = Column(String(50), nullable=True)   # Clinic phone number
    website       = Column(String(255), nullable=True)  # Clinic website URL
    email         = Column(String(255), nullable=True)  # Clinic contact email
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), onupdate=func.now())

