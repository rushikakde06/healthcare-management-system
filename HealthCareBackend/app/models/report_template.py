# app/models/report_template.py
from sqlalchemy import Column, Integer, String, Text, Boolean, ForeignKey, DateTime
from sqlalchemy.sql import func
from app.core.database import Base


class ReportTemplate(Base):
    __tablename__ = "report_templates"

    id            = Column(Integer, primary_key=True)
    name          = Column(String(100), nullable=False)
    template_type = Column(String(50), nullable=False)
    file_path     = Column(String(500), nullable=False)
    s3_url        = Column(String(500), nullable=True)
    description   = Column(Text)
    is_active     = Column(Boolean, default=True)
    created_by    = Column(Integer, ForeignKey("users.id"))
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), onupdate=func.now())