from pydantic import BaseModel
from typing import Optional, Literal
from datetime import datetime


class CreateConsultationRequest(BaseModel):
    doctor_id: int
    scheduled_at: datetime
    notes: Optional[str] = None
    # Required — must be explicitly set by the user. No default.
    # Allowed values: "video" (Jitsi call) or "in_person" (physical clinic visit)
    consultation_type: Literal["video", "in_person"]


class RescheduleRequest(BaseModel):
    scheduled_at: datetime
    notes: Optional[str] = None


class UpdateStatusRequest(BaseModel):
    status: str


# ADD THIS
class JitsiRoomResponse(BaseModel):
    consultation_id: int
    jitsi_room_id: str
    jitsi_url: str
    status: str
