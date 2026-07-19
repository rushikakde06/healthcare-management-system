from pydantic import BaseModel
from typing import Optional


class TranscriptSaveRequest(BaseModel):
    consultation_id: int
    speaker: str  # 'patient' or 'doctor'
    text: str


class TranscriptResponse(BaseModel):
    id: int
    consultation_id: int
    speaker: str
    text: str
    created_at: str