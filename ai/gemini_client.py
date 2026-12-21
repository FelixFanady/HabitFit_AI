"""Google AI Studio (Gemini API) text and multimodal vision client."""

from __future__ import annotations

import base64
from dataclasses import dataclass
import json
import os
from pathlib import Path
import random
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .openrouter_client import load_dotenv

GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"


class GeminiError(RuntimeError):
    """Raised when Google Gemini API fails or is not configured."""

    def __init__(
        self, message: str, *, retryable: bool = False, retry_after: float | None = None
    ) -> None:
        super().__init__(message)
        self.retryable = retryable
        self.retry_after = retry_after


@dataclass(frozen=True)
class GeminiResponse:
    """Successful response from Gemini API."""

    content: str
    model_used: str


def _int_env(name: str, default: int) -> int:
    try:
        return max(1, int(os.getenv(name, str(default))))
    except ValueError:
        return default


def _is_placeholder(value: str) -> bool:
    normalized = value.strip().lower()
    return not normalized or "your-key-here" in normalized or "your_" in normalized


class GeminiClient:
    """Standard-library HTTP client for Google AI Studio Gemini generateContent."""

    def __init__(
        self,
        api_key: str,
        default_model: str = "gemini-3.5-flash",
        vision_model: str = "gemini-3.5-flash",
        timeout_seconds: int = 25,
        *,
        max_attempts: int = 2,
        retry_base_seconds: float = 0.6,
        fallback_models: tuple[str, ...] = (),
        total_deadline_seconds: float = 25.0,
        sleep=time.sleep,
    ) -> None:
        if _is_placeholder(api_key):
            raise GeminiError(
                "GEMINI_API_KEY belum diisi. Tambahkan API key Google AI Studio ke .env.",
                retryable=True,
            )
        self.api_key = api_key.strip()
        self.default_model = default_model.strip() or "gemini-3.5-flash"
        self.vision_model = vision_model.strip() or self.default_model
        self.timeout_seconds = max(1, timeout_seconds)
        self.max_attempts = max(1, max_attempts)
        self.retry_base_seconds = max(0.0, retry_base_seconds)
        self.fallback_models = tuple(m.strip() for m in fallback_models if m.strip())
        self.total_deadline_seconds = max(1.0, total_deadline_seconds)
        self._sleep = sleep

    @classmethod
    def from_environment(cls) -> "GeminiClient":
        project_root = Path(__file__).resolve().parents[1]
        load_dotenv(project_root / ".env")
        try:
            timeout = int(os.getenv("GEMINI_TIMEOUT_SECONDS", "25"))
        except ValueError as error:
            raise GeminiError("GEMINI_TIMEOUT_SECONDS harus berupa angka bulat.") from error
        return cls(
            api_key=os.getenv("GEMINI_API_KEY", ""),
            default_model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash"),
            vision_model=os.getenv("GEMINI_VISION_MODEL", "gemini-3.5-flash"),
            timeout_seconds=timeout,
            max_attempts=_int_env("GEMINI_MAX_ATTEMPTS", 2),
            retry_base_seconds=float(os.getenv("GEMINI_RETRY_BASE_SECONDS", "0.6") or 0.6),
            fallback_models=tuple(
                os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash-lite,gemini-2.5-flash").split(",")
            ),
        )

    def _post_generate_content(
        self,
        *,
        model: str,
        payload: dict[str, Any],
    ) -> GeminiResponse:
        """Kirim permintaan dengan retry (backoff) dan model cadangan bila Gemini sedang sibuk.

        Error sementara (503 "high demand", 429, timeout, jaringan) dicoba ulang. Bila model
        utama tetap gagal, model cadangan dicoba. Error permanen (400/401/403) langsung dilempar.
        """
        started = time.monotonic()
        candidates = [model] + [m for m in self.fallback_models if m != model]
        last_error: GeminiError | None = None
        for candidate in candidates:
            for attempt in range(self.max_attempts):
                try:
                    return self._post_once(model=candidate, payload=payload)
                except GeminiError as error:
                    last_error = error
                    if not error.retryable:
                        raise
                    if time.monotonic() - started >= self.total_deadline_seconds:
                        raise
                    if attempt + 1 < self.max_attempts:
                        delay = error.retry_after
                        if delay is None:
                            delay = self.retry_base_seconds * (2**attempt) + random.uniform(0, 0.4)
                        self._sleep(min(8.0, max(0.0, delay)))
        assert last_error is not None
        raise last_error

    def _post_once(
        self,
        *,
        model: str,
        payload: dict[str, Any],
    ) -> GeminiResponse:
        # API key lewat header, bukan query string, agar tidak tercatat di log URL/proxy.
        url = f"{GEMINI_BASE_URL}/{model}:generateContent"
        request = Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": self.api_key},
            method="POST",
        )
        try:
            with urlopen(request, timeout=self.timeout_seconds) as response:
                body = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            details = error.read().decode("utf-8", errors="replace")[:500]
            retryable = error.code in {408, 409, 429} or error.code >= 500
            retry_after: float | None = None
            try:
                retry_after = float(error.headers.get("Retry-After", ""))
            except (TypeError, ValueError, AttributeError):
                retry_after = None
            raise GeminiError(
                f"Gemini HTTP {error.code}: {details}",
                retryable=retryable,
                retry_after=retry_after,
            ) from error
        except URLError as error:
            raise GeminiError(
                f"Tidak dapat menghubungi Gemini API: {error.reason}", retryable=True
            ) from error
        except TimeoutError as error:
            raise GeminiError(
                f"Gemini API melewati batas waktu {self.timeout_seconds} detik.",
                retryable=True,
            ) from error
        except json.JSONDecodeError as error:
            raise GeminiError(
                "Gemini API mengembalikan respons yang bukan JSON valid.", retryable=True
            ) from error

        try:
            parts = body["candidates"][0]["content"]["parts"]
            text_chunks = [part.get("text", "") for part in parts if isinstance(part, dict)]
            content = "\n".join(chunk for chunk in text_chunks if chunk).strip()
        except (KeyError, IndexError, TypeError) as error:
            raise GeminiError(
                "Format respons Gemini API tidak berisi kandidat teks.", retryable=True
            ) from error

        if not content:
            raise GeminiError("Gemini API mengembalikan jawaban kosong.", retryable=True)
        return GeminiResponse(content=content, model_used=model)

    def chat(
        self,
        *,
        system_prompt: str,
        user_message: str,
        model: str | None = None,
        temperature: float = 0.25,
        response_mime_type: str | None = None,
    ) -> GeminiResponse:
        target_model = (model or self.default_model).strip()
        generation_config: dict[str, Any] = {"temperature": temperature}
        if response_mime_type:
            generation_config["responseMimeType"] = response_mime_type

        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_message}]}],
            "generationConfig": generation_config,
        }
        return self._post_generate_content(model=target_model, payload=payload)

    def analyze_food_image(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        system_prompt: str,
        user_prompt: str,
        model: str | None = None,
    ) -> GeminiResponse:
        target_model = (model or self.vision_model).strip()
        encoded = base64.b64encode(image_bytes).decode("ascii")
        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": user_prompt},
                        {"inlineData": {"mimeType": mime_type, "data": encoded}},
                    ],
                }
            ],
            "generationConfig": {
                "temperature": 0.15,
                "responseMimeType": "application/json",
            },
        }
        return self._post_generate_content(model=target_model, payload=payload)
