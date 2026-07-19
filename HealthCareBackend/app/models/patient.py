from sqlalchemy import Column, Integer, String, ForeignKey

from app.core.database import Base


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id"))

    phone = Column(String)

    gender = Column(String)

    abha_number = Column(String(50), nullable=True)  # ← ADD

    consultation_role = Column(String(50), nullable=True, default="telehealth") 