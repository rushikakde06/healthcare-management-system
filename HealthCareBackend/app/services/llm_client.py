"""
Single entry point for every LLM call in the platform.

All AI features (report fill, prescription extraction, transcript diarization)
go through this module. Swapping providers means editing _build_client() and the
LLM_* env vars — no call site changes.

Provider is selected by LLM_PROVIDER:
  "azure"  → Azure OpenAI  (default; current production setup)
  "openai" → OpenAI direct / any OpenAI-compatible server via LLM_BASE_URL
"""

import json
import logging
import re

from app.core.config import settings

logger = logging.getLogger(__name__)

# Provider clients are constructed once and reused across requests.
_client = None
_client_provider = None


SUPPORTED_PROVIDERS = {"azure", "openai"}


class LLMError(RuntimeError):
    """Raised when the LLM is unreachable, unconfigured, or returns unusable output."""


def is_configured() -> bool:
    """True when the active provider is known and has the credentials it needs."""
    if settings.LLM_PROVIDER not in SUPPORTED_PROVIDERS:
        return False
    if settings.LLM_PROVIDER == "azure":
        return bool(settings.AZURE_OPENAI_KEY and settings.AZURE_OPENAI_ENDPOINT)
    return bool(settings.OPENAI_API_KEY or settings.LLM_BASE_URL)


def _build_client():
    """Lazily construct the provider client so the app boots without credentials."""
    global _client, _client_provider

    provider = settings.LLM_PROVIDER

    if _client is not None and _client_provider == provider:
        return _client

    if provider not in SUPPORTED_PROVIDERS:
        raise LLMError(
            f"Unknown LLM_PROVIDER '{provider}'. Expected one of: {', '.join(sorted(SUPPORTED_PROVIDERS))}."
        )

    if not is_configured():
        raise LLMError(
            f"LLM provider '{provider}' is not configured. "
            "Set the required LLM_/AZURE_OPENAI_ env vars (see .env.example)."
        )

    if provider == "azure":
        from openai import AzureOpenAI
        _client = AzureOpenAI(
            api_key=settings.AZURE_OPENAI_KEY,
            azure_endpoint=settings.AZURE_OPENAI_ENDPOINT,
            api_version=settings.AZURE_OPENAI_API_VERSION,
            timeout=settings.LLM_TIMEOUT_SECONDS,
            max_retries=settings.LLM_MAX_RETRIES,
        )
    elif provider == "openai":
        from openai import OpenAI
        _client = OpenAI(
            api_key=settings.OPENAI_API_KEY,
            base_url=settings.LLM_BASE_URL or None,
            timeout=settings.LLM_TIMEOUT_SECONDS,
            max_retries=settings.LLM_MAX_RETRIES,
        )
    _client_provider = provider
    logger.info(f"[LLM] Initialized provider={provider} model={_model_name()}")
    return _client


def _model_name() -> str:
    """Azure addresses models by deployment name; other providers by model id."""
    if settings.LLM_PROVIDER == "azure":
        return settings.AZURE_OPENAI_DEPLOYMENT
    return settings.LLM_MODEL


def reset_client() -> None:
    """Drop the cached client. Used by tests and after a config change."""
    global _client, _client_provider
    _client, _client_provider = None, None


def chat(system: str, user: str, temperature: float = 0, max_tokens: int | None = None) -> str:
    """Send a system+user prompt and return the assistant's raw text."""
    client = _build_client()

    kwargs = {
        "model": _model_name(),
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    if max_tokens is not None:
        kwargs["max_tokens"] = max_tokens

    try:
        response = client.chat.completions.create(**kwargs)
    except Exception as e:
        # Do not leak provider payloads (may echo transcript content) into logs.
        logger.error(f"[LLM] Request failed: {type(e).__name__}")
        raise LLMError("The AI service is currently unavailable.") from e

    content = response.choices[0].message.content
    if not content or not content.strip():
        raise LLMError("The AI service returned an empty response.")

    usage = getattr(response, "usage", None)
    if usage:
        logger.info(
            f"[LLM] model={_model_name()} "
            f"prompt_tokens={usage.prompt_tokens} completion_tokens={usage.completion_tokens}"
        )

    return content.strip()


def chat_json(system: str, user: str, temperature: float = 0, max_tokens: int | None = None):
    """
    Send a prompt whose response is expected to be JSON, and return it parsed.

    Every call site previously reimplemented markdown-fence stripping (one omitted
    it entirely). That logic lives here now.

    Returns a dict, or a list when the model emits a top-level array — the
    diarization endpoints already branch on both. Raises LLMError otherwise.
    """
    raw = chat(system, user, temperature=temperature, max_tokens=max_tokens)
    return _parse_json_response(raw)


def _parse_json_response(raw: str):
    """Extract a JSON value from a model response, tolerating markdown fences."""
    text = raw.strip()

    # ```json ... ```  or  ``` ... ```
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        # Fall back to the outermost {...} or [...] span, for models that add prose.
        span = re.search(r"\{.*\}|\[.*\]", text, re.DOTALL)
        if not span:
            logger.error("[LLM] Response contained no JSON object")
            raise LLMError("The AI returned an invalid response format.")
        try:
            parsed = json.loads(span.group(0))
        except json.JSONDecodeError:
            logger.error("[LLM] Response was not valid JSON")
            raise LLMError("The AI returned an invalid response format.")

    if not isinstance(parsed, (dict, list)):
        raise LLMError("The AI returned an unexpected response shape.")

    return parsed
