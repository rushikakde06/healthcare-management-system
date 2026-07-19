import io
import os
import tempfile
import logging
import httpx

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from pydub import AudioSegment

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.config import settings
from app.models.transcript import Transcript
from app.models.consultation import Consultation
from app.models.user import User
from app.services.s3_service import upload_audio_to_s3, delete_audio_from_s3, generate_presigned_url
from app.services.llm_client import chat_json, LLMError

# Shared by /upload and /re-split — previously duplicated, with the re-split copy
# missing the "never return empty" and ASR-mishearing rules.
DIARIZATION_SYSTEM_PROMPT = """You are a conversation diarization expert for a telemedicine platform.

You will receive a raw ASR transcript of a two-person conversation between a DOCTOR and a PATIENT
during an in-person clinic visit. The conversation may be about health, general greetings,
or follow-up discussion — all of it is valid clinic dialogue.

YOUR ONLY JOB: Split the text into turns and assign each turn to either "doctor" or "patient".
You MUST always produce output — never return an empty conversation array.
Even if the content seems casual or non-medical, still split it into turns.

SPEAKER IDENTIFICATION RULES:
- DOCTOR uses professional language, asks questions about health, gives diagnoses/advice
- PATIENT responds, describes their condition, gives personal details
- "How can I help you / Good morning" at the start → DOCTOR
- "I have / I feel / My name is" → PATIENT
- "I recommend / Take this medicine / Come back in" → DOCTOR
- "Thank you doctor / Yes doctor" → PATIENT
- CRITICAL: Do NOT assume the DOCTOR always speaks first. Either the DOCTOR or PATIENT may start the conversation. Use context to decide.

CLEANING RULES:
- Remove filler words: um, uh, hmm, ah, er
- Fix common ASR mishearing: "body acne" → "body ache", "stemma" → "asthma"
- CRITICAL: Preserve all numeric values, medical measurements, temperatures, dosages, and blood pressure readings EXACTLY as numeric digits (e.g., "101 F", "98.6", "2 days", "5 mg", "120/80"). If they are spelled out as words, CONVERT them to digits.
- CRITICAL: You MUST translate the ENTIRE conversation into professional English, regardless of the original language. The ASR may return Hindi or Marathi words written in the English alphabet (e.g. "Namaskar", "aaj aap"). You MUST detect these and translate them perfectly into English. The final output MUST be 100% English.
- Merge consecutive sentences from the SAME speaker into ONE turn
- Only split when speaker changes

OUTPUT: Return ONLY this exact JSON. No markdown, no backticks, no explanation.

{
  "conversation": [
    {"sequence": 1, "speaker": "doctor", "text": "cleaned text"},
    {"sequence": 2, "speaker": "patient", "text": "cleaned text"}
  ],
  "total_turns": 2,
  "summary": "one sentence summary of the conversation"
}"""

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s"
)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/voice-meeting", tags=["Voice Meeting"])

# ─── Helper: compress any browser audio to 16kHz mono WAV ────────────────────
# Strategy:
#  1. Auto-detect (no format hint)  — handles odd browser WebM/OGG variants
#  2. Explicit format               — as declared by file extension
#  3. Fallback chain                — try webm → ogg → mp4 → mp3 → wav
def _compress_to_wav(audio_bytes: bytes, fmt: str) -> bytes:
    logger.info(f"[VM-COMPRESS] Input: {len(audio_bytes)} bytes, format hint: {fmt}")

    # Write to temp file — ffmpeg needs seekback (fails on BytesIO pipes for webm/mkv)
    tmp_in = tempfile.NamedTemporaryFile(suffix=f".{fmt}", delete=False)
    try:
        tmp_in.write(audio_bytes)
        tmp_in.flush()
        tmp_in.close()
        tmp_path = tmp_in.name

        seg = None
        last_error = None

        # Strategy 1: Auto-detect (let ffmpeg sniff the format)
        try:
            seg = AudioSegment.from_file(tmp_path)
            logger.info(f"[VM-COMPRESS] Strategy 1 (auto-detect) succeeded")
        except Exception as e:
            last_error = e
            logger.warning(f"[VM-COMPRESS] Strategy 1 (auto-detect) failed: {e}")

        # Strategy 2: Explicit format from extension
        if seg is None:
            try:
                seg = AudioSegment.from_file(tmp_path, format=fmt)
                logger.info(f"[VM-COMPRESS] Strategy 2 (explicit fmt={fmt}) succeeded")
            except Exception as e:
                last_error = e
                logger.warning(f"[VM-COMPRESS] Strategy 2 (fmt={fmt}) failed: {e}")

        # Strategy 3: Fallback chain of common browser audio formats
        if seg is None:
            for fallback_fmt in ["webm", "ogg", "mp4", "mp3", "wav", "m4a"]:
                if fallback_fmt == fmt:
                    continue  # already tried
                try:
                    seg = AudioSegment.from_file(tmp_path, format=fallback_fmt)
                    logger.info(f"[VM-COMPRESS] Strategy 3 (fallback fmt={fallback_fmt}) succeeded")
                    break
                except Exception as e:
                    last_error = e
                    logger.warning(f"[VM-COMPRESS] Strategy 3 fallback={fallback_fmt} failed: {e}")

        if seg is None:
            raise ValueError(
                f"Could not decode audio after all strategies. "
                f"Last error: {last_error}. "
                f"Please upload a valid WAV, MP3, WebM, OGG, or MP4 file."
            )

        seg = seg.set_channels(1).set_frame_rate(16000)
        buf = io.BytesIO()
        seg.export(buf, format="wav")
        wav_bytes = buf.getvalue()
        logger.info(f"[VM-COMPRESS] Output: {len(wav_bytes)} bytes")
        return wav_bytes

    finally:
        try:
            os.unlink(tmp_in.name)
        except OSError:
            pass


def _detect_format(filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return ext if ext in {"wav", "webm", "ogg", "mp3", "mp4", "m4a"} else "webm"


# ─────────────────────────────────────────────────────────────────────────────
# POST /voice-meeting/{consultation_id}/upload
#   Doctor uploads audio after the in-person meeting.
#   1. Compress audio → WAV
#   2. Send to ASR → raw text
#   3. Send raw text to GPT → doctor/patient split
#   4. Save split turns in DB (transcripts table)
#   5. Return full conversation
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{consultation_id}/upload")
async def upload_voice_meeting(
    consultation_id: int,
    audio: UploadFile = File(...),
    language: str = Form("mr"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    logger.info(f"[VM-UPLOAD] doctor_id={current_user.id} | consultation={consultation_id}")

    # ── Auth: only DOCTOR ──────────────────────────────────────────────────────
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can upload voice meeting audio")

    # ── Validate consultation ──────────────────────────────────────────────────
    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This consultation does not belong to you")

    if consultation.consultation_type != "in_person":
        raise HTTPException(
            status_code=400,
            detail=(
                f"This consultation is of type '{consultation.consultation_type}'. "
                "Voice upload is only for 'in_person' consultations."
            )
        )

    # ── Read & compress audio ──────────────────────────────────────────────────
    try:
        audio_bytes = await audio.read()
        fmt = _detect_format(audio.filename or "audio.webm")

        # ── Upload original audio to S3 (non-blocking — log error, don't fail) ──
        try:

            # Delete old recording from S3 first to prevent orphaned files
            if consultation.recording_url:
                delete_audio_from_s3(consultation.recording_url)


            s3_key = upload_audio_to_s3(
                file_bytes=audio_bytes,
                filename=audio.filename or f"audio.{fmt}",
                consultation_id=consultation_id
            )
            consultation.recording_url = s3_key
            db.commit()
            logger.info(f"[VM-UPLOAD] Audio saved to S3 for consultation {consultation_id}")
        except Exception as s3_err:
            logger.warning(f"[VM-UPLOAD] S3 upload failed (transcript will continue): {type(s3_err).__name__}")

        wav_bytes = _compress_to_wav(audio_bytes, fmt)
    except Exception as e:
        logger.error(f"[VM-UPLOAD] Compress failed: {type(e).__name__}")
        raise HTTPException(status_code=400, detail="Audio processing failed. Please check the file format and try again.")

    # ── ASR: raw text ──────────────────────────────────────────────────────────
    try:
        async with httpx.AsyncClient(timeout=300, verify=False) as http:
            if language in ["hi", "mr"]:
                asr_response = await http.post(
                    settings.MULTI_STT_API_URL,
                    data={"language_id": language},
                    files={"file": ("audio.wav", wav_bytes, "audio/wav")}
                )
            else:
                asr_response = await http.post(
                    settings.STT_API_URL,
                    files={"file": ("audio.wav", wav_bytes, "audio/wav")}
                )

        if asr_response.status_code != 200:
            logger.error(f"[VM-UPLOAD] ASR error response: {asr_response.status_code}")
            raise HTTPException(status_code=502, detail="Speech recognition service returned an error. Please try again.")

        raw_text: str = asr_response.json().get("transcript", "").strip()
        logger.info(f"[VM-UPLOAD] ASR transcript received ({len(raw_text)} chars)")

        if not raw_text:
            raise HTTPException(status_code=400, detail="ASR returned empty transcript — audio may be silent")

    except httpx.RequestError as e:
        logger.error(f"[VM-UPLOAD] ASR unreachable: {type(e).__name__}")
        raise HTTPException(status_code=503, detail="Speech recognition service is currently unreachable. Please try again later.")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"[VM-UPLOAD] ASR unexpected error: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="An error occurred during audio transcription. Please try again.")

    # ── Save raw full_conversation transcript ──────────────────────────────────
    # Delete any previous voice meeting raw text for this consultation
    db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker == "voice_full_conversation"
    ).delete(synchronize_session=False)
    db.commit()

    raw_record = Transcript(
        consultation_id=consultation_id,
        speaker="voice_full_conversation",
        text=raw_text
    )
    db.add(raw_record)
    db.commit()
    db.refresh(raw_record)
    logger.info(f"[VM-UPLOAD] Saved raw transcript id={raw_record.id}")

    # ── split into doctor / patient turns ──────────────────────────────
    try:
        parsed = chat_json(
            DIARIZATION_SYSTEM_PROMPT,
            (
                "Split this clinic conversation transcript into DOCTOR and PATIENT turns.\n"
                "Always assign every sentence to either doctor or patient. Never leave the conversation empty.\n\n"
                f"TRANSCRIPT:\n{raw_text}"
            ),
        )

        turns = parsed.get("conversation", []) if isinstance(parsed, dict) else parsed
        summary = parsed.get("summary", "") if isinstance(parsed, dict) else ""
        logger.info(f"[VM-SPLIT] AI returned {len(turns)} turn(s)")

    except LLMError as e:
        logger.error(f"[VM-SPLIT] LLM error: {e}")
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        logger.error(f"[VM-SPLIT] Unexpected error: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="AI processing failed. Please try again.")

    # ── Save split turns (delete old voice meeting splits first) ───────────────
    db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker.in_(["voice_doctor", "voice_patient"])
    ).delete(synchronize_session=False)
    db.commit()

    saved = []
    for turn in turns:
        speaker_raw = turn.get("speaker", "unknown").lower()
        # Prefix with "voice_" to distinguish from Jibri transcripts
        speaker = f"voice_{speaker_raw}" if speaker_raw in ("doctor", "patient") else f"voice_{speaker_raw}"
        text = turn.get("text", "").strip()
        sequence = turn.get("sequence", len(saved) + 1)

        if not text:
            continue

        record = Transcript(
            consultation_id=consultation_id,
            speaker=speaker,
            text=text
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        saved.append({
            "sequence": sequence,
            "speaker": speaker_raw.upper(),
            "text": text,
            "db_id": record.id
        })
        logger.info(f"[VM-SPLIT] Saved turn [{speaker}] ({len(text)} chars)")

    logger.info(f"[VM-UPLOAD] Done — {len(saved)} turns saved for consultation {consultation_id}")

    if consultation.status != "completed":
        consultation.status = "completed"
        db.commit()
        logger.info(f"[VM-UPLOAD] Consultation {consultation_id} auto-marked as completed.")

    return {
        "success": True,
        "consultation_id": consultation_id,
        "raw_transcript_id": raw_record.id,
        "total_turns": len(saved),
        "summary": summary,
        "conversation": sorted(saved, key=lambda x: x["sequence"])
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /voice-meeting/{consultation_id}/transcript
#   Returns the saved voice meeting transcript (split turns) for a consultation.
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/{consultation_id}/transcript")
def get_voice_transcript(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    # Access check — doctor or patient of this consultation
    if current_user.id not in [consultation.doctor_id, consultation.patient_id]:
        raise HTTPException(status_code=403, detail="Access denied")

    rows = db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker.in_(["voice_doctor", "voice_patient"])
    ).order_by(Transcript.created_at).all()

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="No voice meeting transcript found. Please upload the audio first."
        )

    return {
        "consultation_id": consultation_id,
        "total_turns": len(rows),
        "transcript": [
            {
                "id": r.id,
                "speaker": r.speaker.replace("voice_", "").upper(),
                "text": r.text,
                "time": str(r.created_at)
            }
            for r in rows
        ]
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /voice-meeting/{consultation_id}/re-split
#   Re-runs GPT split on the already-saved raw ASR text.
#   Useful if the automatic split was incorrect.
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/{consultation_id}/re-split")
async def re_split_voice_transcript(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    logger.info(f"[VM-RESPLIT] doctor_id={current_user.id} | consultation={consultation_id}")

    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can re-split transcripts")

    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This consultation does not belong to you")

    # Fetch existing raw text
    raw_record = db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker == "voice_full_conversation"
    ).order_by(Transcript.created_at.desc()).first()

    if not raw_record:
        raise HTTPException(
            status_code=404,
            detail="No raw voice transcript found. Please upload audio first via POST /upload."
        )

    raw_text = raw_record.text
    logger.info(f"[VM-RESPLIT] Raw text: {raw_text[:100]}...")

    # GPT-4o re-split
    try:
        parsed = chat_json(
            DIARIZATION_SYSTEM_PROMPT,
            (
                "Re-split this clinic conversation into DOCTOR and PATIENT turns.\n"
                "Always assign every sentence to either doctor or patient. Never leave the conversation empty.\n\n"
                f"TRANSCRIPT:\n{raw_text}"
            ),
        )

        turns = parsed.get("conversation", []) if isinstance(parsed, dict) else parsed
        summary = parsed.get("summary", "") if isinstance(parsed, dict) else ""

    except LLMError as e:
        logger.error(f"[VM-RESPLIT] LLM error: {e}")
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        logger.error(f"[VM-RESPLIT] Unexpected error: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="AI processing failed. Please try again.")

    # Delete old splits and save new ones
    db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker.in_(["voice_doctor", "voice_patient"])
    ).delete(synchronize_session=False)
    db.commit()

    saved = []
    for turn in turns:
        speaker_raw = turn.get("speaker", "unknown").lower()
        speaker = f"voice_{speaker_raw}" if speaker_raw in ("doctor", "patient") else f"voice_{speaker_raw}"
        text = turn.get("text", "").strip()
        sequence = turn.get("sequence", len(saved) + 1)

        if not text:
            continue

        record = Transcript(
            consultation_id=consultation_id,
            speaker=speaker,
            text=text
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        saved.append({
            "sequence": sequence,
            "speaker": speaker_raw.upper(),
            "text": text,
            "db_id": record.id
        })

    if consultation.status != "completed":
        consultation.status = "completed"
        db.commit()
        logger.info(f"[VM-RESPLIT] Consultation {consultation_id} auto-marked as completed.")

    return {
        "success": True,
        "consultation_id": consultation_id,
        "total_turns": len(saved),
        "summary": summary,
        "conversation": sorted(saved, key=lambda x: x["sequence"])
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /voice-meeting/{consultation_id}/recording
#   Returns a clean internal download URL
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/{consultation_id}/recording")
def get_recording_info(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can access recordings")

    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This is not your consultation")
    if not consultation.recording_url:
        raise HTTPException(status_code=404, detail="No recording found for this consultation")

    return {
        "success": True,
        "consultation_id": consultation_id,
        "recording_available": True,
        "download_url": f"/voice-meeting/{consultation_id}/recording/download",
        "message": "Use the download_url to stream the recording securely."
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /voice-meeting/{consultation_id}/recording/download
#   Proxy endpoint — fetches the audio from S3 internally and streams it
#   back to the client.
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/{consultation_id}/recording/download")
def download_recording(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "DOCTOR":
        raise HTTPException(status_code=403, detail="Only doctors can access recordings")

    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="This is not your consultation")
    if not consultation.recording_url:
        raise HTTPException(status_code=404, detail="No recording found for this consultation")

    # Generate pre-signed URL internally — never returned to client
    try:
        internal_url = generate_presigned_url(
            s3_key=consultation.recording_url,
            expiry_seconds=300  # 5 minutes — used immediately
        )
    except Exception as e:
        logger.error(f"[VM-DOWNLOAD] Pre-sign failed for consultation={consultation_id}: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Could not generate download link")

    # Fetch the file from S3 and stream it to the client
    try:
        import httpx as _httpx
        r = _httpx.get(internal_url, timeout=120, follow_redirects=True)
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail="Could not retrieve recording from storage")

        ext = consultation.recording_url.rsplit(".", 1)[-1] if "." in consultation.recording_url else "wav"
        filename = f"recording_consultation_{consultation_id}.{ext}"

        return StreamingResponse(
            content=iter([r.content]),
            media_type=r.headers.get("content-type", "audio/wav"),
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"'
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"[VM-DOWNLOAD] Stream failed for consultation={consultation_id}: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Could not stream the recording file")
