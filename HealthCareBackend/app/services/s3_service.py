# app/services/s3_service.py

import boto3
import os
import uuid
import logging
import requests
from app.core.config import settings

logger = logging.getLogger(__name__)

# Local fallback root, served by the /static mount in main.py.
LOCAL_STORAGE_DIR = os.path.join("app", "static", "uploads")


def is_s3_configured() -> bool:
    """S3 is optional. Without credentials the app stores files on local disk."""
    return bool(
        settings.AWS_S3_BUCKET_NAME
        and settings.AWS_ACCESS_KEY_ID
        and settings.AWS_SECRET_ACCESS_KEY
    )


def save_locally(data: bytes, key: str) -> str:
    """
    Persist bytes under app/static/uploads/<key> and return the served path.

    Used whenever S3 is unconfigured so report generation, recordings and
    branding assets still work in local and demo deployments.
    """
    path = os.path.join(LOCAL_STORAGE_DIR, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(data)
    logger.info(f"[LOCAL-STORE] Saved {len(data)} bytes to {key}")
    return f"/static/uploads/{key}"


def hide_aws_details(url: str) -> str:
    """Removes the AWS bucket and region domain, returning a relative path."""
    if not url:
        return url
    aws_domain = f"https://{settings.AWS_S3_BUCKET_NAME}.s3.{settings.AWS_REGION}.amazonaws.com"
    return url.replace(aws_domain, "")


def get_s3_client():
    return boto3.client(
        "s3",
        region_name=settings.AWS_REGION,
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY
    )


def upload_image_to_s3(
    file_bytes: bytes,
    filename: str,
    report_id: int
) -> str:
    """
    Upload report image to S3.
    Returns the public S3 URL.
    """
    s3  = get_s3_client()
    ext = filename.split(".")[-1]
    key = f"report_images/{report_id}/{uuid.uuid4().hex}.{ext}"

    try:
        s3.put_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key,
            Body=file_bytes,
            ContentType=f"image/{ext}"
        )
        logger.info(f"[S3-IMAGE] Uploaded report image for report_id={report_id}")
    except Exception as e:
        logger.error(f"[S3-IMAGE] Upload failed for report_id={report_id}: {type(e).__name__}")
        raise

    url = f"/{key}"
    return url


def download_image_from_s3(s3_url: str) -> bytes:
    response = requests.get(s3_url, timeout=30)
    if response.status_code != 200:
        raise Exception(f"S3 download failed with status {response.status_code}")
    return response.content


def delete_image_from_s3(s3_url: str):
    """Delete image from S3."""
    s3 = get_s3_client()

    key = s3_url.split(
        f"{settings.AWS_S3_BUCKET_NAME}.s3."
        f"{settings.AWS_REGION}.amazonaws.com/"
    )[-1]

    try:
        s3.delete_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key
        )
        logger.info(f"[S3-DELETE] Deleted object: {key}")
    except Exception as e:
        logger.error(f"[S3-DELETE] Delete failed: {type(e).__name__}")
        raise


def upload_audio_to_s3(
    file_bytes: bytes,
    filename: str,
    consultation_id: int
) -> str:
    """
    Upload consultation audio recording to S3.
    Stores under healthportal/recordings/consultation_{id}/{uuid}.ext
    Returns the S3 object key (stored in DB, used to generate pre-signed URLs later).
    """
    s3  = get_s3_client()
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "webm"
    key = f"healthportal/recordings/consultation_{consultation_id}/{uuid.uuid4().hex}.{ext}"

    content_type_map = {
        "webm": "audio/webm",
        "mp3":  "audio/mpeg",
        "mp4":  "audio/mp4",
        "wav":  "audio/wav",
        "ogg":  "audio/ogg",
        "m4a":  "audio/mp4",
    }
    content_type = content_type_map.get(ext, "application/octet-stream")

    try:
        s3.put_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key,
            Body=file_bytes,
            ContentType=content_type
        )
        logger.info(f"[S3-AUDIO] Uploaded audio for consultation_id={consultation_id}")
    except Exception as e:
        logger.error(f"[S3-AUDIO] Upload failed for consultation_id={consultation_id}: {type(e).__name__}")
        raise

    return key   # Return S3 key only — NOT the public URL


def delete_audio_from_s3(s3_key: str) -> None:
    """
    Delete a previously uploaded audio recording from S3 by its stored key.
    Called before uploading a replacement recording to prevent orphaned files.
    Non-blocking: logs on failure but never raises.
    """
    if not s3_key:
        return
    s3 = get_s3_client()
    try:
        s3.delete_object(Bucket=settings.AWS_S3_BUCKET_NAME, Key=s3_key)
        logger.info(f"[S3-AUDIO] Deleted old recording (key: .../{s3_key.split('/')[-1]})")
    except Exception as e:
        logger.warning(f"[S3-AUDIO] Could not delete old recording: {type(e).__name__}")


def generate_presigned_url(s3_key: str, expiry_seconds: int = 3600) -> str:
    """
    Generate a secure pre-signed URL for a given S3 key.
    Default expiry: 1 hour (3600 seconds).
    """
    s3 = get_s3_client()
    try:
        url = s3.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": settings.AWS_S3_BUCKET_NAME,
                "Key":    s3_key
            },
            ExpiresIn=expiry_seconds
        )
        return url
    except Exception as e:
        logger.error(f"[S3-PRESIGN] Failed to generate pre-signed URL: {type(e).__name__}")
        raise


def upload_branding_to_s3(
    file_bytes: bytes,
    filename: str,
    doctor_id: int,
    asset_type: str  # "logo" | "signature"
) -> str:
    """
    Upload doctor branding asset (logo or signature) to S3.
    Returns the public S3 URL.
    Path: healthportal/doctor_branding/{doctor_id}/{asset_type}/{uuid}.{ext}
    """
    s3  = get_s3_client()
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "png"
    key = f"healthportal/doctor_branding/{doctor_id}/{asset_type}/{uuid.uuid4().hex}.{ext}"

    content_type_map = {
        "png":  "image/png",
        "jpg":  "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
    }
    content_type = content_type_map.get(ext, "image/png")

    try:
        s3.put_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key,
            Body=file_bytes,
            ContentType=content_type
        )
        logger.info(f"[S3-BRANDING] Uploaded {asset_type} for doctor_id={doctor_id}")
    except Exception as e:
        logger.error(f"[S3-BRANDING] Upload failed ({asset_type}) for doctor_id={doctor_id}: {type(e).__name__}")
        raise

    url = f"/{key}"
    return url


def upload_pdf_to_s3(pdf_bytes: bytes, draft_id: int) -> str:
    """
    Upload a finalized report PDF to S3.
    Returns the public S3 URL.
    Path: healthportal/reports/draft_{draft_id}/{uuid}.pdf
    """
    key = f"healthportal/reports/draft_{draft_id}/{uuid.uuid4().hex}.pdf"

    if not is_s3_configured():
        return save_locally(pdf_bytes, key)

    s3 = get_s3_client()
    try:
        s3.put_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key,
            Body=pdf_bytes,
            ContentType="application/pdf"
        )
        logger.info(f"[S3-PDF] Uploaded report PDF for draft_id={draft_id}")
    except Exception as e:
        logger.error(f"[S3-PDF] Upload failed for draft_id={draft_id}: {type(e).__name__}")
        raise

    url = f"/{key}"
    return url


def upload_template_docx_to_s3(docx_bytes: bytes, template_id: int) -> str:
    """
    Upload a generated report template DOCX to S3.
    Returns the S3 object key (stored in DB).
    Path: healthportal/templates/template_{template_id}/{uuid}.docx
    """
    s3  = get_s3_client()
    key = f"healthportal/templates/template_{template_id}/{uuid.uuid4().hex}.docx"

    try:
        s3.put_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key,
            Body=docx_bytes,
            ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        logger.info(f"[S3-DOCX] Uploaded template DOCX for template_id={template_id}")
    except Exception as e:
        logger.error(f"[S3-DOCX] Upload failed for template_id={template_id}: {type(e).__name__}")
        raise

    return key


def get_s3_object_stream(s3_key: str):
    """
    Fetch object from S3 and return the streaming body.
    Used for proxying file downloads directly through the backend.
    """
    s3 = get_s3_client()
    try:
        response = s3.get_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=s3_key
        )
        return response['Body']
    except Exception as e:
        logger.error(f"[S3-STREAM] Failed to fetch object for key={s3_key}: {type(e).__name__}")
        raise


def upload_draft_image_to_s3(image_bytes: bytes, draft_id: int, slot_number: int, content_type: str = "image/jpeg") -> str:
    """
    Upload a report draft image to S3.
    Returns the public S3 URL (since we don't have presigned logic setup for the frontend yet, 
    but we will use backend fetching for the PDF generation).
    """
    s3  = get_s3_client()
    key = f"healthportal/drafts/draft_{draft_id}/slot_{slot_number}_{uuid.uuid4().hex[:8]}.jpg"

    try:
        s3.put_object(
            Bucket=settings.AWS_S3_BUCKET_NAME,
            Key=key,
            Body=image_bytes,
            ContentType=content_type
        )
        logger.info(f"[S3-IMAGE] Uploaded draft_id={draft_id} slot={slot_number}")
    except Exception as e:
        logger.error(f"[S3-IMAGE] Upload failed for draft_id={draft_id}: {type(e).__name__}")
        raise

    url = f"/{key}"
    return url


def get_s3_image_base64(s3_url: str) -> str:
    """
    Securely fetches an image from S3 using the boto3 SDK and converts it to Base64.
    Uses URL path parsing (urllib.parse) instead of string matching to extract the
    S3 object key — making it robust against any domain/region format variations.
    Returns None if fetching fails.
    """
    import base64
    from urllib.parse import urlparse

    if not s3_url:
        return None

    try:
        # Robustly extract the S3 object key from the URL path.
        # This works regardless of bucket name, region, or URL format variations.
        parsed = urlparse(s3_url)
        key = parsed.path.lstrip("/")

        if not key:
            logger.warning("[S3-BASE64] Could not extract a valid key from the image URL")
            return None

        logger.info(f"[S3-BASE64] Fetching image via SDK for key suffix: .../{key.split('/')[-1]}")

        s3 = get_s3_client()
        response = s3.get_object(Bucket=settings.AWS_S3_BUCKET_NAME, Key=key)
        image_bytes = response['Body'].read()
        b64 = base64.b64encode(image_bytes).decode("utf-8")

        logger.info(f"[S3-BASE64] Successfully encoded image ({len(image_bytes)} bytes)")
        return b64

    except Exception as e:
        logger.warning(f"[S3-BASE64] Failed to fetch image from S3: {type(e).__name__}")
        return None
