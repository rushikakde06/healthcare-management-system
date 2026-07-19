from pydantic import BaseModel
from typing import Optional, List


class FrequencyCheckboxes(BaseModel):
    """Grouped 3-meal checkbox model (Morning / Afternoon / Evening)."""
    morning_before:   bool = False
    morning_after:    bool = False
    afternoon_before: bool = False
    afternoon_after:  bool = False
    evening_before:   bool = False
    evening_after:    bool = False
    as_needed:        bool = False


class MedicineItem(BaseModel):
    name:                 str
    dose:                 Optional[str]                = None
    route:                Optional[str]                = None   # e.g. Oral, IV, Topical
    frequency:            Optional[str]                = None   # kept for backward-compat
    frequency_checkboxes: Optional[FrequencyCheckboxes] = None
    duration:             Optional[str]                = None
    instructions:         Optional[str]                = None   # Special instructions


class CreatePrescriptionRequest(BaseModel):
    consultation_id:           int
    diagnosis:                 str
    medicines:                 List[MedicineItem]
    notes:                     Optional[str]       = None
    investigations:            Optional[List[str]] = None   # e.g. ["CBC", "Chest X-Ray"]
    # ── Reference section ───────────────────────────────────────────────────
    reference_nutritionist:    bool           = False
    reference_physiotherapist: bool           = False
    reference_other:           Optional[str]  = None
    follow_up_date:            Optional[str]  = None


class UpdatePrescriptionRequest(BaseModel):
    diagnosis:                 Optional[str]            = None
    medicines:                 Optional[List[MedicineItem]] = None
    notes:                     Optional[str]            = None
    investigations:            Optional[List[str]]      = None
    reference_nutritionist:    Optional[bool]           = None
    reference_physiotherapist: Optional[bool]           = None
    reference_other:           Optional[str]            = None
    follow_up_date:            Optional[str]            = None