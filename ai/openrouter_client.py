"""Resilient OpenRouter client using only the Python standard library."""

from __future__ import annotations

from dataclasses import dataclass
import json
import os
from pathlib import Path
from typing import Any, Iterable
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

# Free model availability can change. Configure *_MODELS in .env to override a chain.
DEFAULT_MODEL_CHAINS: dict[str, tuple[str, ...]] = {
    "OPENROUTER_HABITFIT_MODEL": (
        "nvidia/nemotron-3-ultra-550b-a55b:free",
        "nvidia/nemotron-3-super-120b-a12b:free",
        "openrouter/free",
    ),
    "OPENROUTER_MEDICAL_MODEL": (
        "nvidia/nemotron-3-ultra-550b-a55b:free",
        "inclusionai/ling-3.0-flash-sante:free",
        "openrouter/free",
    ),
    "OPENROUTER_NUTRITION_MODEL": (
        "nvidia/nemotron-3-super-120b-a12b:free",
        "nvidia/nemotron-3.5-lightning:free",
        "openrouter/free",
    ),
    "OPENROUTER_FITNESS_MODEL": (
        "nvidia/nemotron-3-super-120b-a12b:free",
        "thinkingmachines/inkling-small:free",
        "openrouter/free",
    ),
    "OPENROUTER_BEHAVIORAL_MODEL": (
        "thinkingmachines/inkling-small:free",
        "nvidia/nemotron-3.5-lightning:free",
        "openrouter/free",
    ),
    "OPENROUTER_PROGRESS_MODEL": (
        "nvidia/nemotron-3-super-120b-a12b:free",
        "nvidia/nemotron-3.5-lightning:free",
        "openrouter/free",
    ),
}


class OpenRouterError(RuntimeError):
    """An OpenRouter error, marked when trying another model is safe."""

    def __init__(self, message: str, *, retryable: bool = False) -> None:
        super().__init__(message)
        self.retryable = retryable


@dataclass(frozen=True)
class ChatResponse:
    """A successful response plus the model that served it."""

    content: str
    model_used: str
    configured_chain: tuple[str, ...]


def _unique_models(models: Iterable[str]) -> tuple[str, ...]:
    return tuple(dict.fromkeys(model.strip() for model in models if model.strip()))


def load_dotenv(path: Path) -> None:
    """Load simple KEY=VALUE entries without replacing existing environment values."""
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


class OpenRouterClient:
    def __init__(
        self,
        api_key: str,
        default_model: str,
        timeout_seconds: int = 30,
        max_local_attempts: int = 1,
    ) -> None:
        if not api_key:
            raise OpenRouterError(
                "OPENROUTER_API_KEY belum diisi. Tambahkan API key Anda ke file .env lokal."
            )
        if not default_model:
            raise OpenRouterError("OPENROUTER_MODEL belum diisi.")
        if timeout_seconds < 1:
            raise OpenRouterError("OPENROUTER_TIMEOUT_SECONDS harus minimal 1 detik.")
        if max_local_attempts < 1:
            raise OpenRouterError("OPENROUTER_MAX_LOCAL_ATTEMPTS harus minimal 1.")
        self.api_key = api_key
        self.default_model = default_model
        self.timeout_seconds = timeout_seconds
        self.max_local_attempts = max_local_attempts

    @classmethod
    def from_environment(cls) -> "OpenRouterClient":
        project_root = Path(__file__).resolve().parents[1]
        load_dotenv(project_root / ".env")
        try:
            timeout = int(os.getenv("OPENROUTER_TIMEOUT_SECONDS", "30"))
            max_local_attempts = int(os.getenv("OPENROUTER_MAX_LOCAL_ATTEMPTS", "1"))
        except ValueError as error:
            raise OpenRouterError(
                "OPENROUTER_TIMEOUT_SECONDS dan OPENROUTER_MAX_LOCAL_ATTEMPTS harus angka bulat."
            ) from error
        return cls(
            api_key=os.getenv("OPENROUTER_API_KEY", ""),
            default_model=os.getenv("OPENROUTER_MODEL", ""),
            timeout_seconds=timeout,
            max_local_attempts=max_local_attempts,
        )

    def models_for(self, env_key: str) -> tuple[str, ...]:
        """Return a deduplicated primary-to-fallback chain for one agent role.

        `OPENROUTER_<ROLE>_MODELS` accepts a comma-separated list. The legacy singular
        `_MODEL` value is accepted and prepended to its role's safe defaults.
        `OPENROUTER_FALLBACK_MODELS` appends shared emergency fallbacks to all roles.
        """
        chain_key = env_key.replace("_MODEL", "_MODELS")
        configured_chain = os.getenv(chain_key, "").split(",")
        legacy_primary = os.getenv(env_key, "").strip()
        default_chain = DEFAULT_MODEL_CHAINS.get(env_key, (self.default_model, "openrouter/free"))
        shared_fallbacks = os.getenv("OPENROUTER_FALLBACK_MODELS", "").split(",")
        return _unique_models(
            [*configured_chain, legacy_primary, *default_chain, *shared_fallbacks]
        )

    def _chat_once(
        self,
        *,
        system_prompt: str,
        user_message: str,
        model: str,
        router_fallbacks: tuple[str, ...],
        temperature: float,
    ) -> ChatResponse:
        payload: dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            "temperature": temperature,
        }
        # OpenRouter attempts this ordered model list within a single request.
        if router_fallbacks:
            payload["models"] = [model, *router_fallbacks]

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        if referer := os.getenv("OPENROUTER_HTTP_REFERER", "").strip():
            headers["HTTP-Referer"] = referer
        if title := os.getenv("OPENROUTER_APP_TITLE", "HabitFit AI").strip():
            headers["X-Title"] = title

        request = Request(
            OPENROUTER_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urlopen(request, timeout=self.timeout_seconds) as response:
                body = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            details = error.read().decode("utf-8", errors="replace")[:500]
            retryable = error.code in {408, 409, 429} or error.code >= 500
            raise OpenRouterError(
                f"OpenRouter HTTP {error.code}: {details}", retryable=retryable
            ) from error
        except URLError as error:
            raise OpenRouterError(
                f"Tidak dapat menghubungi OpenRouter: {error.reason}", retryable=True
            ) from error
        except TimeoutError as error:
            raise OpenRouterError(
                f"OpenRouter melewati batas waktu {self.timeout_seconds} detik.", retryable=True
            ) from error
        except json.JSONDecodeError as error:
            raise OpenRouterError(
                "OpenRouter mengembalikan respons yang bukan JSON valid.", retryable=True
            ) from error

        try:
            content = body["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as error:
            raise OpenRouterError(
                "Format respons OpenRouter tidak berisi pesan assistant.", retryable=True
            ) from error
        if not isinstance(content, str) or not content.strip():
            raise OpenRouterError("OpenRouter mengembalikan jawaban kosong.", retryable=True)
        return ChatResponse(
            content=content.strip(),
            model_used=str(body.get("model") or model),
            configured_chain=(model, *router_fallbacks),
        )

    def chat(
        self,
        *,
        system_prompt: str,
        user_message: str,
        models: tuple[str, ...] | None = None,
        temperature: float = 0.25,
    ) -> ChatResponse:
        """Call OpenRouter with router fallback and bounded client-side retry.

        The first request passes the complete model chain to OpenRouter. A second local
        attempt is optional because repeating every fallback after router routing can
        multiply wait time for rate-limited free models.
        """
        chain = _unique_models(models or (self.default_model,))
        if not chain:
            raise OpenRouterError("Tidak ada model yang dikonfigurasi untuk agen ini.")

        failures: list[str] = []
        attempt_count = min(len(chain), self.max_local_attempts)
        for index, model in enumerate(chain[:attempt_count]):
            try:
                return self._chat_once(
                    system_prompt=system_prompt,
                    user_message=user_message,
                    model=model,
                    router_fallbacks=chain[index + 1 :],
                    temperature=temperature,
                )
            except OpenRouterError as error:
                failures.append(f"{model}: {error}")
                if not error.retryable:
                    raise

        raise OpenRouterError(
            "Semua percobaan model gagal merespons: " + " | ".join(failures),
            retryable=True,
        )
