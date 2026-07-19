# from pydantic import BaseModel, EmailStr


# class PatientRegisterRequest(BaseModel):
#     name: str
#     email: EmailStr
#     password: str
#     phone: str
#     gender: str
#     abha_number: Optional[str] = None  # ← ADD


from typing import Optional
from pydantic import BaseModel, EmailStr


class PatientRegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: str
    gender: str
    abha_number: Optional[str] = None  # ← ADD THIS