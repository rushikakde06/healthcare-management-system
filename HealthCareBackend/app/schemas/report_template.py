# app/schemas/report_template.py
from pydantic import BaseModel
from typing import Optional


class CreateTemplateRequest(BaseModel):
    name: str
    template_type: str
    description: Optional[str] = None


class UpdateTemplateRequest(BaseModel):
    name: Optional[str] = None
    template_type: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None