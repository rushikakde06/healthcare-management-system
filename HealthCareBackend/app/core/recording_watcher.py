import os
import io
import re
import httpx
import logging
from pydub import AudioSegment
from sqlalchemy.orm import Session
from app.core.config import settings

logger = logging.getLogger(__name__)
STT_API_URL = settings.STT_API_URL


def compress_audio(audio_bytes: bytes, fmt: str) -> bytes:
    logger.info(f"[WATCHER] Compressing format: {fmt}")
    audio_segment = AudioSegment.from_file(
        io.BytesIO(audio_bytes), format=fmt
    )
    audio_segment = audio_segment.set_channels(1)
    audio_segment = audio_segment.set_frame_rate(16000)
    wav_buffer = io.BytesIO()
    audio_segment.export(wav_buffer, format="wav")
    wav_bytes = wav_buffer.getvalue()
    logger.info(f"[WATCHER] Compressed size: {len(wav_bytes)} bytes")
    return wav_bytes


async def process_recording(
    recording_path: str,
    consultation_id: int,
    db: Session
):
    logger.info(f"[WATCHER] Processing: {recording_path}")

    try:
        with open(recording_path, "rb") as f:
            audio_bytes = f.read()

        logger.info(f"[WATCHER] File size: {len(audio_bytes)} bytes")

        if recording_path.endswith(".mp4"):
            fmt = "mp4"
        elif recording_path.endswith(".webm"):
            fmt = "webm"
        elif recording_path.endswith(".ogg"):
            fmt = "ogg"
        else:
            fmt = "wav"

        wav_bytes = compress_audio(audio_bytes, fmt)

        async with httpx.AsyncClient(timeout=300, verify=False) as client:
            response = await client.post(
                STT_API_URL,
                files={"file": ("recording.wav", wav_bytes, "audio/wav")}
            )

        logger.info(f"[WATCHER] STT Status: {response.status_code}")

        if response.status_code != 200:
            logger.error(f"[WATCHER] STT failed: {response.text}")
            return False

        result = response.json()
        transcribed_text = result.get("transcript") or ""

        if not transcribed_text:
            logger.warning("[WATCHER] Empty transcript")
            return False

        from app.models.transcript import Transcript

        # Step 1 — Full conversation save
        full_transcript = Transcript(
            consultation_id=consultation_id,
            speaker="conversation",
            text=transcribed_text
        )
        db.add(full_transcript)
        db.commit()
        db.refresh(full_transcript)
        logger.info(f"[WATCHER] Full transcript saved: id={full_transcript.id}")

        # Step 2 — Auto split doctor/patient
        sentences = re.split(r'(?<=[.!?])\s+', transcribed_text.strip())
        sentences = [s.strip() for s in sentences if s.strip()]

        logger.info(f"[WATCHER] Splitting into {len(sentences)} lines")

        for i, sentence in enumerate(sentences):
            speaker = "doctor" if i % 2 == 0 else "patient"
            split = Transcript(
                consultation_id=consultation_id,
                speaker=speaker,
                text=sentence
            )
            db.add(split)

        db.commit()
        logger.info(f"[WATCHER] Split done — {len(sentences)} lines saved")

        return True

    except Exception as e:
        logger.error(f"[WATCHER] Error: {type(e).__name__}: {str(e)}")
        return False