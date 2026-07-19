import logging
from app.services.llm_client import chat_json, LLMError

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """
You are an expert AI medical assistant for a telemedicine platform.

INPUT: A doctor-patient consultation transcript and potentially an AI consultation summary.

YOUR JOB:
Extract prescription details based on the doctor's instructions in the transcript.
You must map the extracted information to exactly match the JSON format below.

FIELD EXTRACTION RULES:

diagnosis
→ The doctor's primary diagnosis or the patient's main issue being treated.
→ Be concise. Example: "Viral fever with upper respiratory tract infection"

medicines
→ An array of medication objects.
→ Extract ANY and ALL medicines, drugs, syrups, or supplements mentioned by the doctor.
→ "name": Name of the medicine (e.g., "Paracetamol", "Cough Syrup").
→ "dose": If mentioned, use exactly. If NOT mentioned, suggest a standard adult dosage (e.g., "500mg", "10ml").
→ "route": Route of administration. If not mentioned, suggest the standard route (e.g., "Oral", "Topical", "IV").
→ "frequency_checkboxes": Based on when the doctor says to take the medicine, set the correct booleans to true.
    The checkboxes are grouped into 3 meal periods (Morning, Afternoon, Evening) with Before/After each:
      - "morning_before"   → true if doctor says "before breakfast" or "morning before food"
      - "morning_after"    → true if doctor says "after breakfast" or "morning after food" or "with morning meal"
      - "afternoon_before" → true if doctor says "before lunch" or "afternoon before food"
      - "afternoon_after"  → true if doctor says "after lunch" or "afternoon after food"
      - "evening_before"   → true if doctor says "before dinner" or "evening before food"
      - "evening_after"    → true if doctor says "after dinner" or "night after food" or "with dinner"
      - "as_needed"        → true if doctor says "as needed", "SOS", or "when required"
    Example: "Take twice a day after food" → morning_after=true, evening_after=true
    Example: "Three times a day before food" → morning_before=true, afternoon_before=true, evening_before=true
→ "duration": If mentioned, use it. If NOT mentioned, suggest standard duration (e.g., "3 days", "5 days").
→ "instructions": Any special instructions (e.g., "Do not crush", "Avoid alcohol", "Complete the full course").

notes
→ Extract ANY general advice, dietary restrictions, follow-up instructions, or lifestyle changes.
→ If brief or missing, SUGGEST standard recovery guidelines. Do not return null.

investigations
→ List any investigations, lab tests, or diagnostic procedures the doctor recommends.
→ Examples: "CBC", "Blood Sugar (Fasting)", "Chest X-Ray", "Urine Routine", "HbA1c", "ECG".
→ If the doctor mentions tests, extract them as a simple string array.
→ If no investigations are mentioned, return an empty array [].

VALIDATION RULES:
→ Always set ALL 7 frequency_checkbox booleans explicitly (true or false). Never omit any.
→ medicines → always an array even if empty [].
→ investigations → always an array even if empty [].
→ Keep the doctor's exact medical terminology.

RETURN ONLY THIS EXACT JSON — NO MARKDOWN, NO EXPLANATION:
{
  "diagnosis": "Diagnosis text",
  "medicines": [
    {
      "name": "Paracetamol",
      "dose": "500mg",
      "route": "Oral",
      "frequency_checkboxes": {
        "morning_before": false,
        "morning_after": true,
        "afternoon_before": false,
        "afternoon_after": false,
        "evening_before": false,
        "evening_after": true,
        "as_needed": false
      },
      "duration": "3 days",
      "instructions": "Take with warm water. Complete the full course."
    }
  ],
  "investigations": ["CBC", "Blood Sugar (Fasting)"],
  "notes": "Drink plenty of warm fluids."
}
"""

def generate_ai_prescription(transcript_text: str, summary_text: str = "") -> dict:
    """
    Extracts prescription details from the transcript and summary using Azure OpenAI.
    """
    try:
        if not transcript_text or len(transcript_text.strip()) < 20:
            raise ValueError("Transcript too short or empty")

        clean_transcript = transcript_text.strip()[:15000]
        clean_summary = summary_text.strip()[:5000] if summary_text else "None"
        
        logger.info(f"[AI] Generating prescription — transcript length: {len(clean_transcript)}")

        parsed = chat_json(
            SYSTEM_PROMPT,
            (
                "Extract the prescription fields from the following consultation.\n\n"
                f"TRANSCRIPT:\n{clean_transcript}\n\n"
                f"SUMMARY / AI REPORT:\n{clean_summary}\n\n"
                "Return ONLY the JSON. No explanation."
            ),
        )

        # Ensure required keys exist
        defaults = {
            "diagnosis": "",
            "medicines": [],
            "notes": ""
        }

        for k, v in defaults.items():
            if k not in parsed:
                parsed[k] = v

        logger.info("[AI] Prescription generated successfully")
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
