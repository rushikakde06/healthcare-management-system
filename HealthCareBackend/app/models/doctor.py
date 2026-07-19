from sqlalchemy import Column, Integer, String, ForeignKey, Boolean
from app.core.database import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    specialization = Column(String)
    license_number = Column(String)
    experience = Column(Integer, default=0)
    city = Column(String(100), nullable=True)
    location = Column(String(255), nullable=True)
    role = Column(String(50), nullable=True, default=None)

    # ← ADD THESE
    is_available = Column(Boolean, default=True)
    available_days = Column(
        String,
        default="Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday"
    )
    available_from = Column(String(10), default="09:00 AM")
    available_to = Column(String(10), default="05:00 PM")

    profile_image_url = Column(String(500), nullable=True, default=None)