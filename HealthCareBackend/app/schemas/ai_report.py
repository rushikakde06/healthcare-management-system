from pydantic import BaseModel
from typing import Optional, List


class MedicationItem(BaseModel):
    name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None


class CreateAIReportRequest(BaseModel):
    consultation_id: int
    template_id: Optional[int] = None


class UpdateAIReportRequest(BaseModel):
    diagnosis_summary: Optional[str] = None
    clinical_findings: Optional[str] = None
    treatment_notes: Optional[str] = None
    recommendations: Optional[str] = None
    medications: Optional[List[MedicationItem]] = None
    followup: Optional[str] = None
    consultation_summary: Optional[str] = None
    additional_notes: Optional[str] = None
    template_id: Optional[int] = None

class DownloadRequest(BaseModel):
    template_id: Optional[int] = None