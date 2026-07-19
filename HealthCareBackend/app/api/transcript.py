import os
import io
import logging
import httpx
import asyncio
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydub import AudioSegment

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.config import settings
from app.models.transcript import Transcript
from app.models.consultation import Consultation
from app.models.user import User
from app.schemas.transcript import TranscriptSaveRequest
from app.services.llm_client import chat_json, LLMError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s"
)
from app.core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/transcribe", tags=["Transcripts"])
STT_API_URL = settings.STT_API_URL


def compress_audio(audio_bytes: bytes, fmt: str) -> bytes:
    logger.info(f"[COMPRESS] Input size: {len(audio_bytes)} bytes")
    logger.info(f"[COMPRESS] Format: {fmt}")

    audio_segment = AudioSegment.from_file(
        io.BytesIO(audio_bytes), format=fmt
    )
    audio_segment = audio_segment.set_channels(1)
    audio_segment = audio_segment.set_frame_rate(16000)

    wav_buffer = io.BytesIO()
    audio_segment.export(wav_buffer, format="wav")
    wav_bytes = wav_buffer.getvalue()

    logger.info(f"[COMPRESS] Output size: {len(wav_bytes)} bytes")
    reduction = (1 - len(wav_bytes) / len(audio_bytes)) * 100
    logger.info(f"[COMPRESS] Reduction: {reduction:.1f}%")

    return wav_bytes


@router.get("/jibri/status")
async def jibri_status(
    current_user: User = Depends(get_current_user)
):
    logger.info(f"[JIBRI] Status check by: {current_user.email}")
    logger.info(f"[JIBRI] API URL: {settings.JIBRI_API_URL}")

    health_urls = [
        f"{settings.JIBRI_API_URL}/jibri/api/v1.0/health",
        f"{settings.JIBRI_API_URL}/jibri/api/v1.0/healthcheck",
        f"{settings.JIBRI_API_URL}/health",
    ]

    for url in health_urls:
        try:
            async with httpx.AsyncClient(timeout=5) as client_http:
                response = await client_http.get(url)
            if response.status_code == 200:
                return {
                    "status": "online",
                    "response": response.json()
                }
        except httpx.ConnectError as e:
            logger.error(f"[JIBRI] ConnectError: {type(e).__name__}")
            continue
        except httpx.TimeoutException:
            logger.error("[JIBRI] Timeout")
            continue
        except Exception as e:
            logger.error(f"[JIBRI] Error: {type(e).__name__}")
            continue

    return {
        "status": "offline",
        "error": "All health endpoints failed"
    }


@router.get("/recordings")
def list_recordings(
    current_user: User = Depends(get_current_user)
):
    path = settings.JIBRI_RECORDINGS_PATH

    if not os.path.exists(path):
        raise HTTPException(
            status_code=404,
            detail="Recordings directory is not configured or unavailable"
        )

    recordings = []
    for root, dirs, files in os.walk(path):
        for f in files:
            if f.endswith(".mp4") or f.endswith(".wav"):
                # Return only the filename, never the full server path
                recordings.append(f)

    return {
        "total": len(recordings),
        "recordings": recordings
    }


@router.post("/audio")
async def transcribe_audio(
    consultation_id: int = Form(...),
    speaker: str = Form(...),
    audio: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    logger.info(f"[AUDIO] By: {current_user.email}")
    logger.info(f"[AUDIO] Consultation: {consultation_id}")
    logger.info(f"[AUDIO] Speaker: {speaker}")
    logger.info(f"[AUDIO] File: {audio.filename}")

    consultation = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    try:
        audio_bytes = await audio.read()
        filename = audio.filename or "audio.wav"

        if filename.endswith(".wav"):
            wav_bytes = compress_audio(audio_bytes, "wav")
        elif filename.endswith(".webm"):
            wav_bytes = compress_audio(audio_bytes, "webm")
        elif filename.endswith(".ogg"):
            wav_bytes = compress_audio(audio_bytes, "ogg")
        elif filename.endswith(".mp3"):
            wav_bytes = compress_audio(audio_bytes, "mp3")
        elif filename.endswith(".mp4"):
            wav_bytes = compress_audio(audio_bytes, "mp4")
        else:
            try:
                wav_bytes = compress_audio(audio_bytes, "webm")
            except Exception:
                wav_bytes = audio_bytes

        async with httpx.AsyncClient(timeout=300, verify=False) as client_http:
            response = await client_http.post(
                STT_API_URL,
                files={"file": ("audio.wav", wav_bytes, "audio/wav")}
            )

        if response.status_code != 200:
            raise HTTPException(status_code=502, detail="STT service returned an error")

        result = response.json()
        transcribed_text = result.get("transcript") or ""

        if not transcribed_text:
            raise HTTPException(status_code=400, detail="No text from STT")

    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="STT service is unreachable")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Audio processing error")

    transcript = Transcript(
        consultation_id=consultation_id,
        speaker=speaker,
        text=transcribed_text
    )
    db.add(transcript)
    db.commit()
    db.refresh(transcript)

    return {
        "success": True,
        "transcript_id": transcript.id,
        "speaker": speaker,
        "text": transcribed_text
    }


@router.post("/save")
def save_transcript(
    payload: TranscriptSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    consultation = db.query(Consultation).filter(
        Consultation.id == payload.consultation_id
    ).first()

    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")

    transcript = Transcript(
        consultation_id=payload.consultation_id,
        speaker=payload.speaker,
        text=payload.text
    )
    db.add(transcript)
    db.commit()
    db.refresh(transcript)

    return {
        "success": True,
        "transcript_id": transcript.id,
        "speaker": payload.speaker,
        "text": payload.text
    }


@router.post("/from-recording/{consultation_id}")
async def transcribe_from_jibri(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    logger.info(f"[JIBRI-STT] Consultation: {consultation_id}")

    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    path = settings.JIBRI_RECORDINGS_PATH
    recording_file = None

    if os.path.exists(path):
        for root, dirs, files in os.walk(path):
            for f in files:
                # Case-insensitive match — Jibri saves filenames in lowercase
                # but jitsi_room_id in DB is stored in Title Case
                if c.jitsi_room_id and c.jitsi_room_id.lower() in f.lower() and (
                    f.endswith(".mp4") or f.endswith(".webm")
                ):
                    recording_file = os.path.join(root, f)
                    break
            if recording_file:
                break

    if not recording_file:
        logger.error(f"[JIBRI-STT] Recording not found for room: {c.jitsi_room_id}")
        raise HTTPException(
            status_code=404,
            detail="Recording file not found for this consultation."
        )

    logger.info(f"[JIBRI-STT] Found: {recording_file}")

    try:
        with open(recording_file, "rb") as f:
            audio_bytes = f.read()

        transcribed_text = ""

        async with httpx.AsyncClient(timeout=300, verify=False) as client_http:
            response = await client_http.post(
                STT_API_URL,
                files={"file": (
                    os.path.basename(recording_file),
                    audio_bytes,
                    "video/mp4"
                )}
            )

        if response.status_code != 200:
            logger.warning(f"[JIBRI-STT] MP4 direct failed: {response.status_code}")
        else:
            result = response.json()
            transcribed_text = result.get("transcript") or ""

        if not transcribed_text:
            audio_segment = AudioSegment.from_file(
                io.BytesIO(audio_bytes), format="mp4"
            )

            logger.info(f"[JIBRI-STT] dBFS: {audio_segment.dBFS}")

            if audio_segment.dBFS < -60:
                logger.warning(f"[JIBRI-STT] Recording is silent (dBFS: {audio_segment.dBFS:.1f}) for consultation")
                raise HTTPException(
                    status_code=400,
                    detail="Recording is silent. Please check the audio and try again."
                )

            audio_segment = audio_segment.set_channels(1)
            audio_segment = audio_segment.set_frame_rate(16000)
            wav_buffer = io.BytesIO()
            audio_segment.export(wav_buffer, format="wav")
            wav_bytes = wav_buffer.getvalue()

            async with httpx.AsyncClient(timeout=300, verify=False) as client_http:
                response = await client_http.post(
                    STT_API_URL,
                    files={"file": ("recording.wav", wav_bytes, "audio/wav")}
                )

            if response.status_code != 200:
                logger.error(f"[JIBRI-STT] STT failed with status {response.status_code}")
                raise HTTPException(status_code=502, detail="Speech recognition service returned an error. Please try again.")

            result = response.json()
            transcribed_text = result.get("transcript") or ""

        if not transcribed_text:
            raise HTTPException(
                status_code=400,
                detail="No text from STT — recording silent or too short"
            )

    except httpx.RequestError as e:
        raise HTTPException(status_code=503, detail="STT service is unreachable")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Audio processing error")

    transcript = Transcript(
        consultation_id=consultation_id,
        speaker="full_conversation",
        text=transcribed_text
    )
    db.add(transcript)

    # Auto-save the recording filename to the consultation for future reference
    c.recording_url = os.path.basename(recording_file)
    db.commit()
    db.refresh(transcript)

    logger.info(f"[JIBRI-STT] Transcript saved: id={transcript.id}, chars={len(transcribed_text)}")

    return {
        "success": True,
        "consultation_id": consultation_id,
        "recording_file": os.path.basename(recording_file),
        "transcript_id": transcript.id,
        "transcript_length": len(transcribed_text),
        "transcript": transcribed_text
    }


@router.get("/{consultation_id}")
def get_transcript(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    consultation = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if current_user.role != "DOCTOR" or consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="this is not your consultation or transcript")

    rows = db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id
    ).order_by(Transcript.created_at).all()

    if not rows:
        raise HTTPException(status_code=404, detail="No transcript found")

    return {
        "consultation_id": consultation_id,
        "total_entries": len(rows),
        "transcript": [
            {
                "id": r.id,
                "speaker": r.speaker,
                "text": r.text,
                "time": str(r.created_at)
            }
            for r in rows
        ]
    }


@router.get("/{consultation_id}/conversation")
def get_conversation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    consultation = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if current_user.role != "DOCTOR" or consultation.doctor_id != current_user.id:
        raise HTTPException(status_code=403, detail="this is not your consultation or transcript")

    rows = db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id
    ).order_by(Transcript.created_at).all()

    conversation_lines = []
    for r in rows:
        if r.speaker == "doctor":
            conversation_lines.append(f"Doctor: {r.text}")
        elif r.speaker == "patient":
            conversation_lines.append(f"Patient: {r.text}")
        elif r.speaker == "full_conversation":
            conversation_lines.append(f"Conversation: {r.text}")
        else:
            conversation_lines.append(f"{r.speaker}: {r.text}")

    return {
        "consultation_id": consultation_id,
        "total_lines": len(conversation_lines),
        "conversation": conversation_lines
    }


@router.post("/split/{consultation_id}")
async def split_conversation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    logger.info(f"[SPLIT] Consultation: {consultation_id}")

    rows = db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker == "full_conversation"
    ).order_by(Transcript.created_at).all()

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="No full_conversation transcript found"
        )

    full_text = " ".join([r.text for r in rows])
    logger.info(f"[SPLIT] Full text: {full_text[:100]}...")

    summary = ""
    turns = []

    try:
        parsed = chat_json(
            """You are a medical conversation diarization expert.

You will receive a raw telemedicine transcript where two people spoke.

SPEAKER IDENTIFICATION RULES:
- DOCTOR: Asks medical questions, gives diagnosis, recommends treatment, asks about symptoms/medications/allergies
- PATIENT: Describes symptoms, answers questions, gives personal info (name, age), says thank you

CONTEXT CLUES:
- "Good afternoon / How can I help you" → DOCTOR
- "I have fever/pain/cough" → PATIENT
- "Do you have any..." → DOCTOR
- "Yes/No doctor" → PATIENT
- "I recommend / Based on your symptoms" → DOCTOR
- "My name is / I am X years old" → PATIENT
- "Thank you doctor" → PATIENT

CLEANING RULES:
- Remove: um, uh, hmm, ah, er
- Fix: "body acne" → "body ache", "stemma" → "asthma", "fields" → "fluids"
- CRITICAL: Preserve all numeric values, medical measurements, temperatures, dosages, and blood pressure readings EXACTLY as numeric digits (e.g., "101 F", "98.6", "2 days", "5 mg", "120/80"). If they are spelled out as words, CONVERT them to digits.
- Merge same speaker consecutive sentences into ONE turn
- Split only when speaker clearly changes

ADDITIONAL RULES:
- If patient mentions personal details (name, age, occupation) → PATIENT
- If someone says "I recommend / prescribe / diagnose" → DOCTOR
- If someone says "I feel / I have / my pain" → PATIENT
- Questions about medical history → DOCTOR
- Answers about daily life, habits → PATIENT
- If completely unclear → assign based on conversation flow

OUTPUT: Return ONLY this exact JSON. No markdown, no backticks, no explanation.

{
  "conversation": [
    {"sequence": 1, "speaker": "doctor", "text": "cleaned text"},
    {"sequence": 2, "speaker": "patient", "text": "cleaned text"}
  ],
  "total_turns": 2,
  "summary": "one line medical summary"
}""",
            f"""Analyze and diarize this telemedicine transcript.

IMPORTANT: Use medical context to identify who is speaking.
Doctor asks questions and gives treatment. Patient describes symptoms and answers.

TRANSCRIPT:
{full_text}""",
        )

        if isinstance(parsed, list):
            turns = parsed
            summary = ""
        else:
            turns = parsed.get("conversation", [])
            summary = parsed.get("summary", "")

        logger.info(f"[SPLIT] Summary: {summary}")
        logger.info(f"[SPLIT] Total turns: {len(turns)}")

    except LLMError as e:
        logger.error(f"[SPLIT] LLM error: {e}")
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        logger.error(f"[SPLIT] Unexpected error: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="AI processing error")

    # Existing splits delete 
    db.query(Transcript).filter(
        Transcript.consultation_id == consultation_id,
        Transcript.speaker.in_(["doctor", "patient"])
    ).delete(synchronize_session=False)
    db.commit()

    # DB save
    saved = []
    for turn in turns:
        speaker = turn.get("speaker", "unknown").lower()
        text = turn.get("text", "").strip()
        sequence = turn.get("sequence", len(saved) + 1)

        if not text:
            continue

        transcript = Transcript(
            consultation_id=consultation_id,
            speaker=speaker,
            text=text
        )
        db.add(transcript)
        db.commit()
        db.refresh(transcript)

        saved.append({
            "sequence": sequence,
            "speaker": speaker,
            "text": text
        })

        logger.info(f"[SPLIT] Saved [{speaker}]: {text[:50]}")

    return {
        "success": True,
        "consultation_id": consultation_id,
        "total_splits": len(saved),
        "summary": summary,
        "conversation": [
            {
                "sequence": s["sequence"],
                "speaker": s["speaker"].upper(),
                "text": s["text"]
            }
            for s in sorted(saved, key=lambda x: x["sequence"])
        ]
    }


@router.post("/jibri/recording-complete")
async def jibri_recording_complete(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    c = db.query(Consultation).filter(
        Consultation.id == consultation_id
    ).first()

    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")

    path = settings.JIBRI_RECORDINGS_PATH
    recording_file = None

    for _ in range(6):
        if os.path.exists(path):
            for root, dirs, files in os.walk(path):
                for f in files:
                    if c.jitsi_room_id in f and (
                        f.endswith(".mp4") or f.endswith(".webm")
                    ):
                        recording_file = os.path.join(root, f)
                        break
                if recording_file:
                    break
        if recording_file:
            break
        await asyncio.sleep(5)

        logger.error(f"[JIBRI-PROCESS] Recording not found for room: {c.jitsi_room_id}")
        raise HTTPException(
            status_code=404,
            detail="Recording file not found for this consultation."
        )

    from app.core.recording_watcher import process_recording
    await process_recording(recording_file, consultation_id, db)

    return {
        "success": True,
        "message": "Transcript generated automatically",
        "consultation_id": consultation_id
    }



    