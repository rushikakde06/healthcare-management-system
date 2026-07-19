# app/models/report_draft_image.py

from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime
from sqlalchemy.sql import func
from app.core.database import Base

class ReportDraftImage(Base):
    __tablename__ = "report_draft_images"

    id          = Column(Integer, primary_key=True, index=True)
    draft_id    = Column(Integer, ForeignKey("report_drafts.id"), nullable=False)
    slot_number = Column(Integer, nullable=False)
    s3_url      = Column(Text, nullable=False)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())
