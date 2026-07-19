from pydantic import BaseModel, EmailStr, validator
from typing import Optional
import re


class CreateDoctorRequest(BaseModel):
    name: str
    email: EmailStr
    password: Optional[str] = None  # ← optional 
    specialization: str
    license_number: str
    experience: Optional[int] = 0
    city: Optional[str] = None
    location: Optional[str] = None
    role: Optional[str] = None  # telehealth / online consultation
    is_available: Optional[bool] = True                                          # ← ADD
    available_days: Optional[str] = "Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday" # ← ADD
    available_from: Optional[str] = "09:00 AM"                                  # ← ADD
    available_to: Optional[str] = "05:00 PM"                                    # ← ADD

    @validator("available_from", "available_to")                                 # ← ADD
    def validate_time_format(cls, v):
        if v is None:
            return v
        pattern = r"^(0[1-9]|1[0-2]):[0-5][0-9] (AM|PM)$"
        if not re.match(pattern, v):
            raise ValueError(
                "Time format wrong. Use HH:MM AM or HH:MM PM. Example: 09:00 AM"
            )
        return v


class UpdateDoctorAvailabilityRequest(BaseModel):                                # ← ADD
    is_available: bool
    available_days: Optional[str] = None
    available_from: Optional[str] = None
    available_to: Optional[str] = None

    @validator("available_from", "available_to")
    def validate_time_format(cls, v):
        if v is None:
            return v
        pattern = r"^(0[1-9]|1[0-2]):[0-5][0-9] (AM|PM)$"
        if not re.match(pattern, v):
            raise ValueError(
                "Time format wrong. Use HH:MM AM or HH:MM PM. Example: 09:00 AM"
            )
        return v