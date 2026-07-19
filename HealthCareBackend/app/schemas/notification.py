from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class AssignNotificationRequest(BaseModel):
    consultation_id: int
    type: str                          # approved / reschedule / cancelled
    scheduled_at: Optional[datetime] = None   # reschedule 


class NotificationResponse(BaseModel):
    id: int
    consultation_id: int
    type: str
    message: str
    meeting_link: Optional[str]
    scheduled_at: Optional[str]
    is_read: bool
    created_at: str