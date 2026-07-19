from dotenv import load_dotenv
import os

load_dotenv()


def _get_env(*names, default=None):
    for name in names:
        value = os.getenv(name)
        if value is not None:
            return value.strip().strip('"').strip("'")
    return default


class Settings:

    DATABASE_URL = os.getenv("DATABASE_URL")

    SECRET_KEY = os.getenv("SECRET_KEY")

    ALGORITHM = os.getenv("ALGORITHM")

    ACCESS_TOKEN_EXPIRE_MINUTES = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60)

    )

    JITSI_DOMAIN = os.getenv("JITSI_DOMAIN")

    JIBRI_RECORDINGS_PATH = os.getenv("JIBRI_RECORDINGS_PATH")
    JIBRI_API_URL = os.getenv("JIBRI_API_URL", "http://jitsi_jibri:2222")

    STT_API_URL = os.getenv("STT_API_URL")
    MULTI_STT_API_URL = os.getenv("MULTI_STT_API_URL")



    # =========================================
    # LLM (provider-agnostic — see app/services/llm_client.py)
    # =========================================

    # "azure" (default) or "openai". Switching providers is an env change only.
    LLM_PROVIDER: str = (_get_env("LLM_PROVIDER", default="azure") or "azure").lower()

    # Model id for non-Azure providers. Azure uses AZURE_OPENAI_DEPLOYMENT instead.
    LLM_MODEL: str = _get_env("LLM_MODEL", default="gpt-4o")

    # Base URL for OpenAI-compatible servers (Ollama, vLLM, a gateway). Blank = default.
    LLM_BASE_URL: str = _get_env("LLM_BASE_URL", default="")

    LLM_TIMEOUT_SECONDS: float = float(_get_env("LLM_TIMEOUT_SECONDS", default="60"))
    LLM_MAX_RETRIES: int = int(_get_env("LLM_MAX_RETRIES", default="2"))

    OPENAI_API_KEY: str = _get_env("OPENAI_API_KEY", default="")

    # ── Azure OpenAI ──
    AZURE_OPENAI_ENDPOINT: str = _get_env("AZURE_OPENAI_ENDPOINT")

    AZURE_OPENAI_DEPLOYMENT: str = _get_env("AZURE_OPENAI_DEPLOYMENT")

    AZURE_OPENAI_API_VERSION: str = _get_env("AZURE_OPENAI_API_VERSION", default="2024-10-01-preview")

    AZURE_OPENAI_KEY: str = _get_env("AZURE_OPENAI_KEY", "AZURE_OPENAI_API_KEY")


    AWS_REGION          = os.getenv("AWS_REGION")
    AWS_S3_BUCKET_NAME  = os.getenv("AWS_S3_BUCKET_NAME")
    AWS_ACCESS_KEY_ID   = os.getenv("AWS_ACCESS_KEY_ID")
    AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")




# LiveKit
    # LIVEKIT_URL = os.getenv("LIVEKIT_URL", "wss://meet.example.local")
    # LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY")
    # LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET")

# =========================================
# GMAIL SMTP (WELCOME EMAIL)
# =========================================

    MAIL_USERNAME: str = os.getenv("MAIL_USERNAME", "")
    MAIL_PASSWORD: str = os.getenv("MAIL_PASSWORD", "")
    MAIL_FROM: str = os.getenv("MAIL_FROM", "")
    MAIL_FROM_NAME: str = os.getenv("MAIL_FROM_NAME", "Tele Healthcare")

settings = Settings()