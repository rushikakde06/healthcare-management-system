import json
import logging
from app.services.llm_client import chat_json, LLMError

logger = logging.getLogger(__name__)


# ─── NEW: Dynamic template-aware AI report filler ─────────────────────────────
def fill_report_from_transcript(transcript_text: str, sections: list) -> dict:
    """
    Dynamically fills report sections using the template's own section schema.

    Args:
        transcript_text: The full consultation transcript (all turns joined).
        sections: List of section dicts from BuilderTemplate.sections_schema
                  e.g. [{"id": "s1", "title": "Indication", "order": 1}, ...]

    Returns:
        {
          "success": True,
          "sections_data": {"s1": "filled text", "s2": "filled text", ...},
          "confidence_score": 0.85,
          "warnings": []
        }
    """
    if not transcript_text or len(transcript_text.strip()) < 20:
        return {"success": False, "error": "Transcript is too short or empty"}

    if not sections:
        return {"success": False, "error": "Template has no sections defined"}

    # ── Build a dynamic section description for the prompt ──
    sorted_sections = sorted(sections, key=lambda s: s.get("order", 0))
    section_lines = "\n".join(
        f'  "{s["id"]}": "{s["title"]}"'
        for s in sorted_sections
    )
    section_keys = [s["id"] for s in sorted_sections]
    # Build an empty JSON skeleton so GPT knows the exact output shape
    empty_output = {s["id"]: None for s in sorted_sections}
    empty_output["confidence_score"] = 0.0
    empty_output["warnings"] = []
    empty_json_str = json.dumps(empty_output, indent=2)

    system_prompt = (
        "You are a senior medical report AI for a clinical documentation system.\n\n"
        "INPUT: A doctor-patient consultation transcript.\n\n"
        "YOUR JOB:\n"
        "Read the transcript carefully and fill ONLY the following report sections.\n"
        "Each key maps to a specific clinical field in the medical report.\n\n"
        "SECTIONS TO FILL (key: field name):\n"
        f"{section_lines}\n\n"
        "RULES:\n"
        "- Fill each field with a concise, clinically accurate sentence or phrase.\n"
        "- Use null if the transcript contains NO relevant information for that field.\n"
        "- NEVER invent or assume medical details not mentioned in the transcript.\n"
        "- Keep the doctor's exact medical terminology intact.\n"
        "- Remove filler words: um, uh, hmm, okay so, you know.\n"
        "- Fix obvious ASR errors: 'body acne' -> 'body ache', 'stemma' -> 'asthma'.\n"
        "- Preserve all numeric values exactly as digits (dosages, measurements, etc.).\n"
        "- confidence_score: 0.0 to 1.0 based on how much of the transcript was usable.\n"
        "- warnings: list any section keys that had insufficient data in the transcript.\n\n"
        "RETURN ONLY THIS EXACT JSON — NO MARKDOWN, NO EXPLANATION:\n"
        f"{empty_json_str}"
    )

    user_message = (
        "Fill the medical report sections from this consultation transcript.\n\n"
        f"TRANSCRIPT:\n{transcript_text.strip()[:15000]}\n\n"
        "Return ONLY the JSON. No explanation."
    )

    try:
        parsed = chat_json(system_prompt, user_message)

        # Extract and remove control fields
        confidence = float(parsed.pop("confidence_score", 0.5))
        warnings   = parsed.pop("warnings", [])

        # Keep only keys that belong to this template
        sections_data = {k: v for k, v in parsed.items() if k in section_keys}

        # Ensure every section key is present (null if AI missed it)
        for key in section_keys:
            if key not in sections_data:
                sections_data[key] = None
                warnings.append(f"Section '{key}' had insufficient data in transcript")

        logger.info(
            f"[AI-FILL] Done — {len(sections_data)} sections | "
            f"confidence={confidence} | warnings={len(warnings)}"
        )

        return {
            "success":          True,
            "sections_data":    sections_data,
            "confidence_score": confidence,
            "warnings":         warnings
        }

    except LLMError as e:
        logger.error(f"[AI-FILL] LLM error: {e}")
        return {"success": False, "error": str(e)}
    except Exception as e:
        logger.error(f"[AI-FILL] Unexpected error: {type(e).__name__}")
        return {"success": False, "error": "An internal error occurred"}


# ─── LEGACY: Hardcoded colonoscopy report (kept for backward compatibility) ────
SYSTEM_PROMPT = """
You are a senior medical report extraction AI for a telemedicine platform.

INPUT: A doctor-patient consultation transcript.

YOUR JOB:
Extract all available medical information from the transcript and map it
to the report fields below. The template is colonoscopy-style but the
transcript can be ANY type of consultation (fever, cough, general checkup, etc).
Map whatever information is available to the most relevant fields.

FIELD EXTRACTION RULES:

indication
-> PRIMARY reason for the consultation — patient's chief complaint
-> Example: "Fever and sore throat for 3 days"

scope
-> Equipment or instrument used if mentioned
-> null if not mentioned

sedation
-> Sedation type if mentioned
-> Default: "Nil"

impression
-> Doctor's FINAL DIAGNOSIS or CONCLUSION — MOST CRITICAL FIELD
-> Extract from doctor's final statement or recommendation

RETURN ONLY THIS EXACT JSON — NO MARKDOWN, NO EXPLANATION:
{
  "patient_id_ref": null,
  "registration_no": null,
  "study": "General Consultation",
  "age": null,
  "gender": null,
  "examined_by": null,
  "hospital_id": null,
  "indication": null,
  "scope": null,
  "sedation": "Nil",
  "extent_exam": null,
  "dre": null,
  "terminal_ileum": null,
  "impression": null,
  "confidence_score": 0.0,
  "extraction_warnings": []
}

"""


def generate_ai_report(transcript_text: str) -> dict:
    """Legacy function — kept for backward compatibility with ai_report.py."""
    try:
        if not transcript_text or len(transcript_text.strip()) < 20:
            raise ValueError("Transcript too short or empty")

        clean = transcript_text.strip()[:15000]
        logger.info(f"[AI] Generating report — transcript length: {len(clean)}")

        parsed = chat_json(
            SYSTEM_PROMPT,
            (
                "Extract all medical report fields from this "
                "consultation transcript.\n\n"
                f"TRANSCRIPT:\n{clean}\n\n"
                "Return ONLY the JSON. No explanation."
            ),
        )

        defaults = {
            "patient_id_ref":      None,
            "registration_no":     None,
            "study":               "COLONOSCOPY",
            "age":                 None,
            "gender":              None,
            "examined_by":         None,
            "hospital_id":         None,
            "indication":          None,
            "scope":               None,
            "sedation":            "Nil",
            "extent_exam":         None,
            "dre":                 None,
            "terminal_ileum":      None,
            "impression":          None,
            "confidence_score":    0.5,
            "extraction_warnings": []
        }

        for k, v in defaults.items():
            if k not in parsed:
                parsed[k] = v

        logger.info(
            f"[AI] Done — confidence: {parsed.get('confidence_score')} "
            f"| warnings: {parsed.get('extraction_warnings')}"
        )
        return {"success": True, "data": parsed}

    except LLMError as e:
        logger.error(f"[AI] LLM error: {e}")
        return {"success": False, "error": str(e)}
    except ValueError as e:
        logger.error(f"[AI] Validation error: {type(e).__name__}")
        return {"success": False, "error": str(e)}
    except Exception as e:
        logger.error(f"[AI] Unexpected error: {type(e).__name__}")
        return {"success": False, "error": "An internal error occurred"}