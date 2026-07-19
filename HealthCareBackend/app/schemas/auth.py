# from pydantic import BaseModel
# from pydantic import EmailStr


# class LoginRequest(BaseModel):

#     email: EmailStr
#     password: str


# class TokenResponse(BaseModel):

#     access_token: str
#     token_type: str




from pydantic import BaseModel
from typing import Optional


class LoginRequest(BaseModel):
    email: str
    password: str
    role: Optional[str] = None  # "ADMIN" / "DOCTOR" / "PATIENT"


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    role: str