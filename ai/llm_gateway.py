"""Unified LLM Gateway: Google Gemini API (Primary) -> OpenRouter API (Fallback)."""

from __future__ import annotations

import base64
from dataclasses import dataclass
import json
import logging
import os
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .gemini_client import GeminiClient, GeminiError
from .openrouter_client import OPENROUTER_URL, OpenRouterClient, OpenRouterError, load_dotenv


logger = logging.getLogger("habitfit.gateway")


class LLMGatewayError(OpenRouterError):
    """Raised when both primary (Gemini) and fallback (OpenRouter) providers fail."""


@dataclass(frozen=True)
class GatewayResponse:
    """Unified response metadata across Gemini and OpenRouter."""

    content: str
    model_used: str
    provider_used: str  # "gemini" | "openrouter"
    fallback_triggered: bool = False
    fallback_reason: str | None = None


def _is_placeholder(value: str) -> bool:
    normalized = value.strip().lower()
    return not normalized or "your-key-here" in normalized or "your_" in normalized


class LLMGateway:
    """Orchestrates primary Gemini API calls with automatic OpenRouter failover."""

    def __init__(
        self,
        gemini_client: GeminiClient | None = None,
        openrouter_client: OpenRouterClient | None = None,
    ) -> None:
        self.gemini_client = gemini_client
        self._openrouter_client = openrouter_client
        self._openrouter_disabled = False

    @property
    def openrouter_client(self) -> OpenRouterClient | None:
        return None if self._openrouter_disabled else self._openrouter_client

    @openrouter_client.setter
    def openrouter_client(self, value: OpenRouterClient | None) -> None:
        self._openrouter_client = value
        self._openrouter_disabled = False

    def _note_openrouter_error(self, error: Exception) -> None:
        """Kunci OpenRouter jenis Management tidak bisa dipakai untuk chat. Hentikan percobaan
        berikutnya agar tiap agen tidak membuang waktu pada fallback yang pasti gagal."""
        if "management key" in str(error).lower() and not self._openrouter_disabled:
            self._openrouter_disabled = True
            logger.warning(
                "OPENROUTER_API_KEY adalah Management key dan ditolak (403). Buat API key biasa di "
                "openrouter.ai/keys. Fallback OpenRouter dinonaktifkan sampai server dijalankan ulang."
            )

    @classmethod
    def from_environment(cls) -> "LLMGateway":
        project_root = Path(__file__).resolve().parents[1]
        load_dotenv(project_root / ".env")

        gemini_client: GeminiClient | None = None
        if not _is_placeholder(os.getenv("GEMINI_API_KEY", "")):
            try:
                gemini_client = GeminiClient.from_environment()
            except GeminiError:
                gemini_client = None

        openrouter_client: OpenRouterClient | None = None
        if not _is_placeholder(os.getenv("OPENROUTER_API_KEY", "")):
            try:
                openrouter_client = OpenRouterClient.from_environment()
            except OpenRouterError:
                openrouter_client = None

        return cls(gemini_client=gemini_client, openrouter_client=openrouter_client)

    def has_any_provider(self) -> bool:
        return self.gemini_client is not None or self.openrouter_client is not None

    def provider_status(self) -> dict[str, bool]:
        return {
            "gemini_configured": self.gemini_client is not None,
            "openrouter_configured": self.openrouter_client is not None,
        }

    def models_for(self, env_key: str) -> tuple[str, ...]:
        if self.openrouter_client is not None:
            return self.openrouter_client.models_for(env_key)
        return ("openrouter/free",)

    def _gemini_model_for(self, model_env_key: str | None) -> str | None:
        if not model_env_key:
            return None
        gemini_key = model_env_key.replace("OPENROUTER_", "GEMINI_")
        return os.getenv(gemini_key, "").strip() or None

    def chat(
        self,
        *,
        system_prompt: str,
        user_message: str,
        model_env_key: str | None = None,
        models: tuple[str, ...] | None = None,
        temperature: float = 0.25,
        response_mime_type: str | None = None,
    ) -> GatewayResponse:
        if not self.has_any_provider():
            raise LLMGatewayError(
                "GEMINI_API_KEY dan OPENROUTER_API_KEY belum diisi. Tambahkan minimal satu API key ke .env."
            )

        gemini_error: str | None = None
        if self.gemini_client is not None:
            try:
                gemini_resp = self.gemini_client.chat(
                    system_prompt=system_prompt,
                    user_message=user_message,
                    model=self._gemini_model_for(model_env_key),
                    temperature=temperature,
                    response_mime_type=response_mime_type,
                )
                return GatewayResponse(
                    content=gemini_resp.content,
                    model_used=gemini_resp.model_used,
                    provider_used="gemini",
                    fallback_triggered=False,
                )
            except GeminiError as err:
                gemini_error = str(err)
                if self.openrouter_client is None:
                    raise LLMGatewayError(gemini_error, retryable=err.retryable) from err

        if self.openrouter_client is not None:
            resolved_models = models or (
                self.openrouter_client.models_for(model_env_key)
                if model_env_key
                else (self.openrouter_client.default_model,)
            )
            try:
                or_resp = self.openrouter_client.chat(
                    system_prompt=system_prompt,
                    user_message=user_message,
                    models=resolved_models,
                    temperature=temperature,
                )
                return GatewayResponse(
                    content=or_resp.content,
                    model_used=or_resp.model_used,
                    provider_used="openrouter",
                    fallback_triggered=gemini_error is not None,
                    fallback_reason=gemini_error,
                )
            except OpenRouterError as err:
                self._note_openrouter_error(err)
                combined = (
                    f"Gemini gagal ({gemini_error}) & OpenRouter gagal ({err})"
                    if gemini_error
                    else str(err)
                )
                raise LLMGatewayError(combined, retryable=err.retryable) from err

        raise LLMGatewayError(gemini_error or "Tidak ada provider LLM yang aktif.")

    def analyze_food_image(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        system_prompt: str,
        user_prompt: str,
    ) -> GatewayResponse:
        if not self.has_any_provider():
            raise LLMGatewayError(
                "GEMINI_API_KEY dan OPENROUTER_API_KEY belum diisi untuk Food Vision AI."
            )

        gemini_error: str | None = None
        if self.gemini_client is not None:
            try:
                resp = self.gemini_client.analyze_food_image(
                    image_bytes=image_bytes,
                    mime_type=mime_type,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                )
                return GatewayResponse(
                    content=resp.content,
                    model_used=resp.model_used,
                    provider_used="gemini",
                    fallback_triggered=False,
                )
            except GeminiError as err:
                gemini_error = str(err)
                if self.openrouter_client is None:
                    raise LLMGatewayError(gemini_error, retryable=err.retryable) from err

        if self.openrouter_client is not None:
            vision_models = [
                m.strip()
                for m in os.getenv(
                    "OPENROUTER_VISION_MODELS",
                    "google/gemini-2.0-flash-exp:free,qwen/qwen2.5-vl-72b-instruct:free,openrouter/free",
                ).split(",")
                if m.strip()
            ]
            data_url = f"data:{mime_type};base64,{base64.b64encode(image_bytes).decode('ascii')}"
            payload: dict[str, Any] = {
                "model": vision_models[0],
                "models": vision_models,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": user_prompt},
                            {"type": "image_url", "image_url": {"url": data_url}},
                        ],
                    },
                ],
                "temperature": 0.15,
            }
            headers = {
                "Authorization": f"Bearer {self.openrouter_client.api_key}",
                "Content-Type": "application/json",
            }
            request = Request(
                OPENROUTER_URL,
                data=json.dumps(payload).encode("utf-8"),
                headers=headers,
                method="POST",
            )
            try:
                with urlopen(request, timeout=self.openrouter_client.timeout_seconds) as response:
                    body = json.loads(response.read().decode("utf-8"))
                content = str(body["choices"][0]["message"]["content"]).strip()
                model_used = str(body.get("model") or vision_models[0])
                return GatewayResponse(
                    content=content,
                    model_used=model_used,
                    provider_used="openrouter",
                    fallback_triggered=gemini_error is not None,
                    fallback_reason=gemini_error,
                )
            except (HTTPError, URLError, TimeoutError, KeyError, IndexError, ValueError) as err:
                self._note_openrouter_error(err)
                combined = (
                    f"Gemini Vision gagal ({gemini_error}) & OpenRouter Vision gagal ({err})"
                    if gemini_error
                    else f"OpenRouter Vision gagal: {err}"
                )
                raise LLMGatewayError(combined, retryable=True) from err

        raise LLMGatewayError(gemini_error or "Tidak ada provider Vision AI yang tersedia.")
