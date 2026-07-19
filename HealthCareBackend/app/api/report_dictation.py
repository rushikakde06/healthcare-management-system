# app/api/report_dictation.py

import io
import os
import base64
import logging
import tempfile
import httpx
import requests

from datetime import datetime, timezone
from typing import Optional, Dict

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session
from jinja2 import Environment, FileSystemLoader, select_autoescape
import io
from xhtml2pdf import pisa

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.consultation import Consultation
from app.models.patient import Patient
from app.models.doctor_profile import DoctorProfile
from app.models.builder_template import BuilderTemplate
from app.models.report_draft import ReportDraft
from app.services.s3_service import upload_pdf_to_s3, hide_aws_details
from app.core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/dictation", tags=["Report Dictation"])

STT_API_URL = settings.STT_API_URL

# ─── Jinja2 environment pointing to app/templates/ ───────────────────────────
TEMPLATES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "templates"))
jinja_env = Environment(
    loader=FileSystemLoader(TEMPLATES_DIR),
    autoescape=select_autoescape(["html"])
)


# ─── Pydantic schemas ─────────────────────────────────────────────────────────
class StartDictationRequest(BaseModel):
    consultation_id: int
    template_id:     int


class EditSectionsRequest(BaseModel):
    sections_data: Dict[str, str]  # { "section_id": "text content" }


# ─── Helper: fetch image from URL and encode to base64 ───────────────────────
def _image_to_base64(url: str) -> Optional[str]:
    """Download an image from URL and return base64 string. Returns None on failure."""
    try:
        resp = requests.get(url, timeout=15)
        if resp.status_code == 200:
            return base64.b64encode(resp.content).decode("utf-8")
    except Exception as e:
        logger.warning(f"[DICTATION] Could not fetch image from {url}: {e}")
    return None


# ─── Helper: build Jinja2 context from draft ─────────────────────────────────
def _build_render_context(draft: ReportDraft, db: Session) -> dict:
    """Assembles all data needed to render the HTML template."""
    # ── Doctor profile ──
    profile = db.query(DoctorProfile).filter(
        DoctorProfile.user_id == draft.doctor_id
    ).first()

    # ── Doctor user (for name) ──
    doctor_user = db.query(User).filter(User.id == draft.doctor_id).first()

    # ── Template (section titles + order) ──
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == draft.template_id
    ).first()

    # ── Consultation + Patient ──
    consultation = db.query(Consultation).filter(
        Consultation.id == draft.consultation_id
    ).first()
    patient_user   = None
    patient_record = None
    if consultation:
        patient_user   = db.query(User).filter(User.id == consultation.patient_id).first()
        patient_record = db.query(Patient).filter(
            Patient.user_id == consultation.patient_id
        ).first()

    # ── Build sections — support both grouped and flat templates ──
    sections_data = draft.sections_data or {}
    section_groups = []   # grouped: [{group_title, image_slot, fields:[{title,content}]}]
    ordered_sections = [] # flat fallback for old templates
    has_groups = False

    if template and template.sections_schema:
        sorted_schema = sorted(template.sections_schema, key=lambda s: s.get("order", 0))

        # Check if any section has a "group" key → use grouped rendering
        has_groups = any(s.get("group") for s in sorted_schema)

        if has_groups:
            # Build ordered group list preserving first-seen order
            seen_groups = {}   # group_title → index in section_groups
            img_slot_counter = 1
            for sec in sorted_schema:
                grp_title  = sec.get("group", "General")
                img_slot   = sec.get("image_slot", None)
                field = {
                    "id":      sec.get("id", ""),
                    "title":   sec.get("title", "Field"),
                    "content": (sections_data.get(sec.get("id", "")) or "").strip()
                }
                if grp_title not in seen_groups:
                    # Determine image slot: use explicit value or auto-increment
                    # IMPORTANT: cast to int — JSON parsing may give a string (e.g. "1" vs 1)
                    slot = int(img_slot) if img_slot is not None else img_slot_counter
                    img_slot_counter += 1
                    seen_groups[grp_title] = len(section_groups)
                    section_groups.append({
                        "group_title": grp_title,
                        "image_slot":  slot,
                        "fields":      [field]
                    })
                else:
                    section_groups[seen_groups[grp_title]]["fields"].append(field)
        else:
            # Flat mode — old templates without group field
            for sec in sorted_schema:
                ordered_sections.append({
                    "id":      sec.get("id", ""),
                    "title":   sec.get("title", "Section"),
                    "content": (sections_data.get(sec.get("id", "")) or "").strip()
                })

    # ── Base64 images ──
    logo_b64 = _image_to_base64(profile.logo_url)      if profile and profile.logo_url      else None
    sig_b64  = _image_to_base64(profile.signature_url) if profile and profile.signature_url  else None

    # ── Footer: all doctors in the same clinic (Option A: match by clinic_name) ──
    footer_doctors = []
    if profile and profile.clinic_name:
        clinic_profiles = db.query(DoctorProfile).filter(
            DoctorProfile.clinic_name == profile.clinic_name
        ).all()
        for cp in clinic_profiles:
            cp_user = db.query(User).filter(User.id == cp.user_id).first()
            if cp_user:
                footer_doctors.append({
                    "name":        cp_user.name or "",
                    "credentials": cp.credentials or "",
                    "designation": cp.designation or "",
                    "signature_base64": _image_to_base64(cp.signature_url) if cp.signature_url else None,
                })
    # If only one doctor or no clinic match, still show the current doctor
    if not footer_doctors:
        footer_doctors.append({
            "name":        doctor_user.name if doctor_user else "Doctor",
            "credentials": profile.credentials if profile else "",
            "designation": profile.designation if profile else "",
            "signature_base64": sig_b64,
        })

    # ── Brand color (fallback to deep maroon) ──
    brand_color = (profile.brand_color or "#8B0000") if profile else "#8B0000"

    # ── Draft Images (S3 to Base64) ──
    from app.models.report_draft_image import ReportDraftImage
    from app.services.s3_service import get_s3_image_base64
    
    draft_images = db.query(ReportDraftImage).filter(
        ReportDraftImage.draft_id == draft.id
    ).all()
    
    slot_images = {}
    for img in draft_images:
        try:
            b64 = get_s3_image_base64(img.s3_url)
            if b64:
                slot_images[str(img.slot_number)] = b64   # always int key
                logger.info(f"[DICTATION] Image loaded for slot {img.slot_number}")
            else:
                logger.warning(f"[DICTATION] Image fetch returned None for slot {img.slot_number}")
        except Exception as e:
            logger.warning(f"[DICTATION] Failed to load image for slot {img.slot_number}: {type(e).__name__}")

    return {
        "draft_id":         draft.id,
        "report_title":     template.study_title if template else "Medical Report",
        "report_date":      datetime.now(timezone.utc).strftime("%d %b %Y"),
        "generated_at":     datetime.now(timezone.utc).strftime("%d %b %Y, %H:%M UTC"),

        # Clinic branding
        "clinic_name":      profile.clinic_name      if profile else None,
        "clinic_address":   profile.clinic_address   if profile else None,
        "accreditation":    profile.accreditation    if profile else None,
        "clinic_phone":     profile.phone            if profile else None,
        "clinic_website":   profile.website          if profile else None,
        "clinic_email":     profile.email            if profile else None,
        "logo_base64":      logo_b64,
        "brand_color":      brand_color,

        # Doctor (primary — for single-doctor legacy display)
        "doctor_name":      doctor_user.name          if doctor_user else "Doctor",
        "credentials":      profile.credentials      if profile else None,
        "designation":      profile.designation      if profile else None,
        "signature_base64": sig_b64,

        # Footer doctors list (all doctors in same clinic)
        "footer_doctors":   footer_doctors,

        # Patient
        "patient_name":     patient_user.name         if patient_user   else "Patient",
        "patient_gender":   patient_record.gender     if patient_record else None,
        "patient_phone":    patient_record.phone      if patient_record else None,
        "patient_abha":     patient_record.abha_number if patient_record else None,

        # Sections (flat fallback for old templates + grouped for new ones)
        "sections":         ordered_sections,
        "section_groups":   section_groups,
        "use_groups":       has_groups,
        "slot_images":      slot_images,
    }



# ─────────────────────────────────────────────────────────────────────────────
# POST /dictation/start
#   Create a new report draft linked to a consultation
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/start")
def start_dictation(
    payload: StartDictationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can start dictation")

    # Validate consultation
    consultation = db.query(Consultation).filter(
        Consultation.id == payload.consultation_id
    ).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This consultation does not belong to you")

    # Validate template
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == payload.template_id,
        BuilderTemplate.is_active == True
    ).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    # Create draft
    draft = ReportDraft(
        consultation_id = payload.consultation_id,
        doctor_id       = current_user.id,
        template_id     = payload.template_id,
        sections_data   = {},
        status          = "draft"
    )
    db.add(draft)
    db.commit()
    db.refresh(draft)

    logger.info(
        f"[DICTATION-START] draft_id={draft.id} "
        f"consultation={payload.consultation_id} "
        f"template={payload.template_id} "
        f"doctor={current_user.id}"
    )

    return {
        "success":       True,
        "draft_id":      draft.id,
        "template_id":   template.id,
        "study_title":   template.study_title,
        "sections":      template.sections_schema,
        "status":        draft.status,
        "message":       "Draft created. Start dictating sections."
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /dictation/{draft_id}/transcribe-section
#   Doctor uploads audio for ONE section → ASR → text saved to that section
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{draft_id}/transcribe-section")
async def transcribe_section(
    draft_id:   int,
    section_id: str,          # query param: which section to fill
    audio:      UploadFile = File(...),
    db:         Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Doctor sends a small audio clip for a single section.
    ASR converts it to text and fills that section in the draft.
    """
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can dictate")

    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This draft does not belong to you")
    if draft.status == "finalized":
        raise HTTPException(status_code=400, detail="Draft is already finalized. Cannot edit.")

    # Validate section_id belongs to the template
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == draft.template_id
    ).first()
    valid_ids = {s.get("id") for s in (template.sections_schema or [])}
    if section_id not in valid_ids:
        raise HTTPException(
            status_code=400,
            detail=f"section_id '{section_id}' is not part of this template"
        )

    # Read audio
    audio_bytes = await audio.read()
    logger.info(
        f"[DICTATION-ASR] draft_id={draft_id} section_id={section_id} "
        f"audio={len(audio_bytes)} bytes"
    )

    # Send to ASR
    try:
        async with httpx.AsyncClient(timeout=120, verify=False) as http:
            asr_response = await http.post(
                STT_API_URL,
                files={"file": (audio.filename or "audio.wav", audio_bytes, "audio/wav")}
            )
        if asr_response.status_code != 200:
            logger.error(f"[DICTATION-ASR] ASR error {asr_response.status_code} for draft_id={draft_id} section={section_id}")
            raise HTTPException(
                status_code=502,
                detail="Speech recognition service returned an error. Please try again."
            )
        raw_text = asr_response.json().get("transcript", "").strip()
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"[DICTATION-ASR] ASR unreachable for draft_id={draft_id}: {type(e).__name__}")
        raise HTTPException(status_code=503, detail="Speech recognition service is currently unreachable. Please try again later.")

    if not raw_text:
        raise HTTPException(
            status_code=400,
            detail="ASR returned empty text — audio may be silent"
        )

    # Save to sections_data
    updated_data = dict(draft.sections_data or {})
    updated_data[section_id] = raw_text
    draft.sections_data = updated_data
    db.commit()
    db.refresh(draft)

    logger.info(f"[DICTATION-ASR] Saved section_id={section_id}: {raw_text[:80]}")

    return {
        "success":    True,
        "draft_id":   draft_id,
        "section_id": section_id,
        "text":       raw_text,
        "message":    "Section transcribed and saved."
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /dictation/{draft_id}/ai-fill
#   AI reads the consultation transcript and auto-fills all template sections
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{draft_id}/ai-fill")
def ai_fill_draft(
    draft_id: int,
    db:       Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Automatically fills all report sections using GPT.
    Reads the consultation transcript from the DB and maps it to the
    doctor's chosen template sections dynamically.
    """
    from app.models.transcript import Transcript
    from app.services.ai_report_service import fill_report_from_transcript

    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can use AI fill")

    # ── Load draft ──
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This draft does not belong to you")
    if draft.status == "finalized":
        raise HTTPException(status_code=400, detail="Draft is finalized — cannot re-fill")

    # ── Load template sections ──
    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == draft.template_id
    ).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    sections = template.sections_schema or []
    if not sections:
        raise HTTPException(
            status_code=400,
            detail="Template has no sections — please configure the template first"
        )

    # ── Load transcript from DB ──
    # Prefer doctor/patient split turns; fall back to full_conversation raw text
    transcript_rows = db.query(Transcript).filter(
        Transcript.consultation_id == draft.consultation_id,
        Transcript.speaker.in_(["doctor", "patient", "full_conversation",
                                 "voice_full_conversation"])
    ).order_by(Transcript.created_at).all()

    if not transcript_rows:
        raise HTTPException(
            status_code=404,
            detail=(
                "This consultation has no transcript yet. Start the consultation "
                "and let it finish, or upload a recording, and the AI will "
                "generate the report from it."
            )
        )

    # Build a readable transcript string
    parts = []
    for row in transcript_rows:
        spk = row.speaker.lower()
        if spk == "doctor":
            parts.append(f"Doctor: {row.text}")
        elif spk == "patient":
            parts.append(f"Patient: {row.text}")
        else:
            # full_conversation / voice_full_conversation — include as-is
            parts.append(row.text)

    full_transcript = "\n".join(parts)
    logger.info(
        f"[AI-FILL] draft_id={draft_id} consultation={draft.consultation_id} "
        f"transcript_chars={len(full_transcript)} sections={len(sections)}"
    )

    # ── Call the dynamic AI filler ──
    result = fill_report_from_transcript(full_transcript, sections)

    if not result.get("success"):
        raise HTTPException(
            status_code=500,
            detail=f"AI fill failed: {result.get('error', 'Unknown error')}"
        )

    # ── Merge AI output into existing draft (AI fills missing, keeps manual edits) ──
    existing = dict(draft.sections_data or {})
    ai_filled = result["sections_data"]

    # Strategy: AI fills empty/null fields; already-typed fields are NOT overwritten
    merged = {}
    for sec in sections:
        key = sec["id"]
        if existing.get(key):                      # doctor already typed something
            merged[key] = existing[key]
        elif ai_filled.get(key):                   # AI found content
            merged[key] = ai_filled[key]
        else:
            merged[key] = None                     # neither had content

    draft.sections_data = merged
    db.commit()
    db.refresh(draft)

    # ── Build human-readable section list for response ──
    section_map = {s["id"]: s["title"] for s in sections}
    filled_sections = [
        {
            "id":      key,
            "title":   section_map.get(key, key),
            "content": val,
            "source":  (
                "manual" if existing.get(key)
                else ("ai" if ai_filled.get(key) else "empty")
            )
        }
        for key, val in sorted(
            merged.items(),
            key=lambda x: next(
                (s.get("order", 0) for s in sections if s["id"] == x[0]), 0
            )
        )
    ]

    logger.info(
        f"[AI-FILL] Saved — draft_id={draft_id} "
        f"ai_filled={sum(1 for s in filled_sections if s['source']=='ai')} "
        f"manual={sum(1 for s in filled_sections if s['source']=='manual')} "
        f"empty={sum(1 for s in filled_sections if s['source']=='empty')}"
    )

    return {
        "success":          True,
        "draft_id":         draft_id,
        "study_title":      template.study_title,
        "confidence_score": result.get("confidence_score", 0.0),
        "warnings":         result.get("warnings", []),
        "sections":         filled_sections,
        "message": (
            f"AI filled {sum(1 for s in filled_sections if s['source'] == 'ai')} "
            f"section(s). Review and generate PDF when ready."
        )
    }


# ─────────────────────────────────────────────────────────────────────────────
# PUT /dictation/{draft_id}
#   Manual edit — doctor types corrections directly
# ─────────────────────────────────────────────────────────────────────────────
@router.put("/{draft_id}")
def edit_draft(
    draft_id: int,
    payload:  EditSectionsRequest,
    db:       Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Manually update section text (merge with existing — partial update allowed)."""
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    if draft.status == "finalized":
        raise HTTPException(status_code=400, detail="Draft is finalized. Cannot edit.")

    updated = dict(draft.sections_data or {})
    updated.update(payload.sections_data)
    draft.sections_data = updated
    db.commit()

    return {
        "success":      True,
        "draft_id":     draft_id,
        "sections_data": draft.sections_data
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /dictation/{draft_id}/images
#   Upload an image for a specific slot
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{draft_id}/images")
async def upload_draft_image(
    draft_id: int,
    slot_number: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    if draft.status == "finalized":
        raise HTTPException(status_code=400, detail="Draft is finalized")

    image_bytes = await file.read()
    from app.services.s3_service import upload_draft_image_to_s3
    from app.models.report_draft_image import ReportDraftImage
    
    s3_url = upload_draft_image_to_s3(image_bytes, draft.id, slot_number, file.content_type)
    
    existing_img = db.query(ReportDraftImage).filter(
        ReportDraftImage.draft_id == draft.id,
        ReportDraftImage.slot_number == slot_number
    ).first()
    
    if existing_img:
        existing_img.s3_url = s3_url
    else:
        new_img = ReportDraftImage(
            draft_id=draft.id,
            slot_number=slot_number,
            s3_url=s3_url
        )
        db.add(new_img)
        
    db.commit()
    return {"success": True, "slot_number": slot_number, "s3_url": hide_aws_details(s3_url)}

# ─────────────────────────────────────────────────────────────────────────────
# DELETE /dictation/{draft_id}/images/{slot_number}
#   Delete an image from a specific slot
# ─────────────────────────────────────────────────────────────────────────────
@router.delete("/{draft_id}/images/{slot_number}")
def delete_draft_image(
    draft_id: int,
    slot_number: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from app.models.report_draft_image import ReportDraftImage
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft or draft.doctor_id != current_user.id:
        raise HTTPException(status_code=404, detail="Draft not found")

    img = db.query(ReportDraftImage).filter(
        ReportDraftImage.draft_id == draft_id,
        ReportDraftImage.slot_number == slot_number
    ).first()
    if img:
        db.delete(img)
        db.commit()
    return {"success": True}


# ─────────────────────────────────────────────────────────────────────────────
# GET /dictation/{draft_id}/images/diagnostic
# Tests each step of the image pipeline and reports the result per slot.
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/{draft_id}/images/diagnostic")
def diagnose_draft_images(
    draft_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Runs a full pipeline check for each uploaded image belonging to this draft.
    Returns per-slot status so you can pinpoint exactly where the image flow breaks.
    """
    from app.models.report_draft_image import ReportDraftImage
    from app.services.s3_service import get_s3_image_base64
    from urllib.parse import urlparse

    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    # ── Step 1: Query DB ──
    db_records = db.query(ReportDraftImage).filter(
        ReportDraftImage.draft_id == draft_id
    ).all()

    if not db_records:
        return {
            "draft_id": draft_id,
            "db_records_found": 0,
            "diagnosis": "NO_DB_RECORDS — no images have been uploaded for this draft.",
            "slots": []
        }

    slot_results = []
    for rec in db_records:
        result = {
            "slot_number": rec.slot_number,
            "db_record": "FOUND",
            "url_stored": "YES" if rec.s3_url else "MISSING",
        }

        # ── Step 2: URL parse check ──
        if not rec.s3_url:
            result["url_parse"] = "SKIPPED — URL is empty"
            result["s3_fetch"] = "SKIPPED"
            result["base64_size_bytes"] = 0
            result["status"] = "FAIL"
            slot_results.append(result)
            continue

        try:
            parsed = urlparse(rec.s3_url)
            key = parsed.path.lstrip("/")
            result["url_parse"] = "OK" if key else "FAIL — empty key after parse"
            result["key_filename"] = key.split("/")[-1] if key else "UNKNOWN"
        except Exception as parse_err:
            result["url_parse"] = f"FAIL — {type(parse_err).__name__}"
            result["s3_fetch"] = "SKIPPED"
            result["base64_size_bytes"] = 0
            result["status"] = "FAIL"
            slot_results.append(result)
            continue

        # ── Step 3: S3 fetch check ──
        try:
            b64 = get_s3_image_base64(rec.s3_url)
            if b64:
                result["s3_fetch"] = "OK"
                result["base64_size_bytes"] = len(b64)
                result["status"] = "PASS — image will render in report"
            else:
                result["s3_fetch"] = "FAIL — returned None (check server logs for error type)"
                result["base64_size_bytes"] = 0
                result["status"] = "FAIL"
        except Exception as s3_err:
            result["s3_fetch"] = f"FAIL — {type(s3_err).__name__}"
            result["base64_size_bytes"] = 0
            result["status"] = "FAIL"

        slot_results.append(result)

    all_pass = all(r["status"] == "PASS — image will render in report" for r in slot_results)

    return {
        "draft_id":        draft_id,
        "db_records_found": len(db_records),
        "overall":         "ALL_OK" if all_pass else "SOME_FAILED — see slot details",
        "slots":           slot_results
    }

# ─────────────────────────────────────────────────────────────────────────────
# GET /dictation/{draft_id}
#   Get a draft with all its sections content
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/{draft_id}")
def get_draft(
    draft_id: int,
    db:       Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    template = db.query(BuilderTemplate).filter(
        BuilderTemplate.id == draft.template_id
    ).first()

    # Return sections in order with their filled content
    sections_with_content = []
    if template:
        for sec in sorted(template.sections_schema, key=lambda s: s.get("order", 0)):
            sections_with_content.append({
                "id":       sec.get("id"),
                "title":    sec.get("title"),
                "required": sec.get("required", True),
                "order":    sec.get("order"),
                "content":  (draft.sections_data or {}).get(sec.get("id"), "")
            })

    return {
        "draft_id":        draft.id,
        "consultation_id": draft.consultation_id,
        "template_id":     draft.template_id,
        "study_title":     template.study_title if template else None,
        "status":          draft.status,
        "pdf_url":         hide_aws_details(draft.pdf_url) if draft.pdf_url else None,
        "sections":        sections_with_content,
        "created_at":      str(draft.created_at),
        "finalized_at":    str(draft.finalized_at) if draft.finalized_at else None
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /dictation/consultation/{consultation_id}
#   All drafts for a consultation
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/consultation/{consultation_id}")
def get_consultation_drafts(
    consultation_id: int,
    db:              Session = Depends(get_db),
    current_user:    User = Depends(get_current_user)
):
    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    drafts = db.query(ReportDraft).filter(
        ReportDraft.consultation_id == consultation_id
    ).order_by(ReportDraft.created_at.desc()).all()

    result = []
    for d in drafts:
        tpl = db.query(BuilderTemplate).filter(BuilderTemplate.id == d.template_id).first()
        result.append({
            "draft_id":    d.id,
            "study_title": tpl.study_title if tpl else None,
            "status":      d.status,
            "pdf_url":     hide_aws_details(d.pdf_url) if d.pdf_url else None,
            "created_at":  str(d.created_at)
        })

    return {
        "consultation_id": consultation_id,
        "total_drafts":    len(result),
        "drafts":          result
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /dictation/{draft_id}/preview
#   Render HTML preview — returns HTML string for frontend to display
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{draft_id}/preview")
def preview_draft(
    draft_id: int,
    db:       Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns rendered HTML of the report.
    Frontend shows this in a modal/iframe so doctor can review before generating PDF.
    """
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    try:
        context = _build_render_context(draft, db)
        tmpl    = jinja_env.get_template("template_preview.html")
        html    = tmpl.render(**context)
    except Exception as e:
        logger.error(f"[DICTATION-PREVIEW] Render failed: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Preview render failed")

    return HTMLResponse(content=html, status_code=200)


# ─────────────────────────────────────────────────────────────────────────────
# POST /dictation/{draft_id}/generate-pdf
#   Finalize: HTML → WeasyPrint → PDF → S3 → save URL → return link
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{draft_id}/generate-pdf")
def generate_pdf(
    draft_id: int,
    db:       Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Converts the draft report to a branded PDF using WeasyPrint.
    Uploads to S3 and saves the URL. Sets status = 'finalized'.
    """
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    # Validation check removed: Allow generating PDFs even if sections are empty for testing/flexibility.

    # Render HTML
    try:
        context = _build_render_context(draft, db)
        tmpl    = jinja_env.get_template("template_preview.html")
        html    = tmpl.render(**context)
    except Exception as e:
        logger.error(f"[DICTATION-PDF] HTML render failed for draft_id={draft_id}: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Could not render the report HTML. Please try again.")

    # xhtml2pdf: HTML → PDF bytes
    try:
        pdf_buffer = io.BytesIO()
        pisa_status = pisa.CreatePDF(html, dest=pdf_buffer)
        if pisa_status.err:
            raise Exception(f"xhtml2pdf error code: {pisa_status.err}")
        pdf_bytes = pdf_buffer.getvalue()
        logger.info(f"[DICTATION-PDF] PDF generated: {len(pdf_bytes)} bytes")
    except Exception as e:
        logger.error(f"[DICTATION-PDF] xhtml2pdf failed for draft_id={draft_id}: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="PDF generation failed. Please try again.")

    # Upload to S3
    try:
        pdf_url = upload_pdf_to_s3(pdf_bytes=pdf_bytes, draft_id=draft.id)
    except Exception as e:
        logger.error(f"[DICTATION-PDF] S3 upload failed: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="PDF upload to S3 failed")

    # Mark as finalized
    draft.pdf_url      = pdf_url
    draft.status       = "finalized"
    draft.finalized_at = datetime.now(timezone.utc)
    db.commit()

    logger.info(
        f"[DICTATION-PDF] Finalized draft_id={draft_id} doctor={current_user.id}"
    )

    from app.services.s3_service import hide_aws_details
    return {
        "success":     True,
        "draft_id":    draft_id,
        "status":      "finalized",
        "pdf_url":     hide_aws_details(pdf_url),
        "message":     "Report finalized and PDF ready for download."
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /dictation/{draft_id}/download-pdf
#   Fetch the finalized PDF directly through the backend to hide S3 URL
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/{draft_id}/download-pdf")
def download_pdf(
    draft_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Downloads the generated PDF file directly.
    Acts as a proxy so the frontend doesn't need to interact with the raw S3 URL.
    """
    draft = db.query(ReportDraft).filter(ReportDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if draft.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    if draft.status != "finalized" or not draft.pdf_url:
        raise HTTPException(status_code=400, detail="PDF has not been generated for this draft yet.")

    try:
        # Securely fetch the file from S3 using the boto3 client instead of a public HTTP request
        from app.services.s3_service import get_s3_object_stream
        
        # draft.pdf_url is now a relative path (e.g. /healthportal/... or absolute). We extract the key.
        from urllib.parse import urlparse
        key = urlparse(draft.pdf_url).path.lstrip("/")
        
        s3_stream = get_s3_object_stream(key)
        pdf_bytes = s3_stream.read()
        
        # Return as a downloadable file attachment
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="Apollo_Report_{draft_id}.pdf"'
            }
        )
    except Exception as e:
        logger.error(f"[DICTATION-PDF] Failed to fetch PDF from S3 for download: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Could not download the PDF file from storage.")
