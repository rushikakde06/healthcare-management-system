"""
AI generation of the post-consultation clinical summary.

Consumes a doctor/patient transcript and produces the sections a doctor expects
to review after a consultation. Goes through app/services/llm_client.py, so it
follows whatever provider LLM_PROVIDER selects.
"""

import logging

from app.services.llm_client import chat_json, LLMError

logger = logging.getLogger(__name__)

MAX_TRANSCRIPT_CHARS = 15000

SYSTEM_PROMPT = """You are a senior clinical documentation AI for a healthcare platform.

INPUT: A doctor-patient consultation transcript.

YOUR JOB:
Produce a structured clinical summary a physician can review and sign.

FIELD RULES:

chief_complaint
-> The patient's primary reason for the visit, in one clinical sentence.

history
-> Relevant history the patient reported: duration, onset, prior conditions,
   medications, allergies. Use null if none was discussed.

observations
-> Objective findings the doctor stated: vitals, examination results.
   Preserve all numeric values exactly as digits. Use null if none.

diagnosis
-> The doctor's clinical impression or working diagnosis. Most important field.

recommendations
-> Treatment plan, prescribed actions, lifestyle advice. One short paragraph.

follow_up
-> Follow-up instruction, e.g. "Review in 5 days if symptoms persist".
   Use null if the doctor gave none.

doctor_notes
-> Any additional clinical note worth recording. Use null if nothing applies.

summary
-> A concise 2-3 sentence overview of the whole consultation.

confidence_score
-> 0.0 to 1.0, based on how much usable clinical content the transcript held.

GLOBAL RULES:
- NEVER invent clinical detail that is not in the transcript. Use null instead.
- Preserve the doctor's medical terminology exactly.
- Remove filler words: um, uh, hmm, okay so.
- Fix obvious speech-recognition errors: "body acne" -> "body ache".
- Keep all numbers as digits (dosages, temperatures, durations, blood pressure).

RETURN ONLY THIS EXACT JSON — NO MARKDOWN, NO EXPLANATION:
{
  "chief_complaint": null,
  "history": null,
  "observations": null,
  "diagnosis": null,
  "recommendations": null,
  "follow_up": null,
  "doctor_notes": null,
  "summary": null,
  "confidence_score": 0.0
}
"""

SECTION_KEYS = [
    "chief_complaint",
    "history",
    "observations",
    "diagnosis",
    "recommendations",
    "follow_up",
    "doctor_notes",
    "summary",
]


def generate_consultation_summary(transcript_text: str) -> dict:
    """
    Build a structured clinical summary from a consultation transcript.

    Returns {"success": True, "data": {...}} or {"success": False, "error": "..."}.
    """
    if not transcript_text or len(transcript_text.strip()) < 20:
        return {"success": False, "error": "Transcript is too short or empty"}

    clean = transcript_text.strip()[:MAX_TRANSCRIPT_CHARS]

    try:
        parsed = chat_json(
            SYSTEM_PROMPT,
            (
                "Produce the clinical summary for this consultation.\n\n"
                f"TRANSCRIPT:\n{clean}\n\n"
                "Return ONLY the JSON. No explanation."
            ),
        )

        confidence = parsed.pop("confidence_score", 0.5)
        data = {key: parsed.get(key) for key in SECTION_KEYS}
        data["confidence_score"] = str(confidence)

        logger.info(f"[AI-SUMMARY] Generated — confidence={confidence}")
        return {"success": True, "data": data}

    except LLMError as e:
        logger.error(f"[AI-SUMMARY] LLM error: {e}")
        return {"success": False, "error": str(e)}
    except Exception as e:
        logger.error(f"[AI-SUMMARY] Unexpected error: {type(e).__name__}")
        return {"success": False, "error": "An internal error occurred"}
