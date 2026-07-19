# app/schemas/patient_report.py
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class CreateReportRequest(BaseModel):
    consultation_id: int
    patient_id_ref:  Optional[str] = None
    age:    Optional[str] = None   # ← ADD
    gender: Optional[str] = None   # ← ADD
    registration_no: Optional[str] = None
    study:           Optional[str] = "COLONOSCOPY"
    examined_by:     Optional[str] = None
    hospital_id:     Optional[str] = None
    indication:      Optional[str] = None
    scope:           Optional[str] = None
    sedation:        Optional[str] = "Nil"
    extent_exam:     Optional[str] = None
    dre:             Optional[str] = None
    terminal_ileum:  Optional[str] = None
    cecum:           Optional[str] = None
    ic_valve:        Optional[str] = None
    ascending_colon: Optional[str] = None
    transverse_colon:Optional[str] = None
    descending_colon: Optional[str] = None   # ← ADD
    rectum:           Optional[str] = None   # ← ADD
    sigmoid_colon:   Optional[str] = None
    limitations:     Optional[str] = None
    impression:      Optional[str] = None

class UpdateReportRequest(CreateReportRequest):
    pass