"""Tes ketahanan pemanggilan AI: retry, model cadangan, pemutus OpenRouter, dan sanitasi error."""

from __future__ import annotations

import json

from ai.gemini_client import GeminiClient, GeminiError, GeminiResponse
from ai.habitfit import UNAVAILABLE_SUMMARY, HabitFitCoordinator
from ai.llm_gateway import LLMGateway
from ai.openrouter_client import OpenRouterError


def _client(script, **kwargs):
    """GeminiClient dengan `_post_once` diganti skrip: daftar hasil atau exception per panggilan."""
    sleeps: list[float] = []
    calls: list[str] = []
    client = GeminiClient(
        "kunci-uji",
        default_model="utama",
        sleep=sleeps.append,
        retry_base_seconds=1.0,
        **kwargs,
    )
    results = iter(script)

    def fake_post_once(*, model, payload):
        calls.append(model)
        item = next(results)
        if isinstance(item, Exception):
            raise item
        return GeminiResponse(content=item, model_used=model)

    client._post_once = fake_post_once  # type: ignore[method-assign]
    return client, calls, sleeps


def _busy():
    return GeminiError("Gemini HTTP 503: high demand", retryable=True)


def test_retries_transient_503_with_backoff_then_succeeds():
    client, calls, sleeps = _client([_busy(), _busy(), "jawaban"])
    assert client.chat(system_prompt="s", user_message="u").content == "jawaban"
    assert calls == ["utama", "utama", "utama"]
    assert len(sleeps) == 2
    assert 1.0 <= sleeps[0] < 1.5 and 2.0 <= sleeps[1] < 2.5  # 1s lalu 2s, ditambah jitter kecil


def test_falls_back_to_next_model_after_attempts_are_exhausted():
    client, calls, _ = _client(
        [_busy(), _busy(), _busy(), "dari-cadangan"], fallback_models=("cadangan",)
    )
    resp = client.chat(system_prompt="s", user_message="u")
    assert resp.content == "dari-cadangan"
    assert resp.model_used == "cadangan"
    assert calls == ["utama", "utama", "utama", "cadangan"]


def test_permanent_error_is_not_retried():
    client, calls, sleeps = _client([GeminiError("Gemini HTTP 403: key", retryable=False)])
    try:
        client.chat(system_prompt="s", user_message="u")
    except GeminiError as error:
        assert not error.retryable
    else:
        raise AssertionError("harus melempar error")
    assert calls == ["utama"] and sleeps == []


def test_retry_after_header_is_honored_and_capped():
    client, _, sleeps = _client(
        [GeminiError("429", retryable=True, retry_after=3.0), GeminiError("429", retryable=True, retry_after=120.0), "ok"]
    )
    client.chat(system_prompt="s", user_message="u")
    assert sleeps == [3.0, 8.0]  # dibatasi 8 detik


def test_gives_up_after_all_models_fail():
    client, calls, _ = _client([_busy()] * 6, fallback_models=("cadangan",))
    try:
        client.chat(system_prompt="s", user_message="u")
    except GeminiError as error:
        assert error.retryable
    else:
        raise AssertionError("harus melempar error")
    assert len(calls) == 6


class _AlwaysFailingGemini:
    def chat(self, **_kwargs):
        raise GeminiError("Gemini HTTP 503: high demand", retryable=True)


class _ManagementKeyOpenRouter:
    default_model = "x"
    calls = 0

    def models_for(self, _key):
        return ("x",)

    def chat(self, **_kwargs):
        type(self).calls += 1
        raise OpenRouterError('OpenRouter HTTP 403: {"error":{"message":"Management key does not have permission"}}')


def test_openrouter_is_switched_off_after_a_management_key_rejection():
    _ManagementKeyOpenRouter.calls = 0
    gateway = LLMGateway(
        gemini_client=_AlwaysFailingGemini(),  # type: ignore[arg-type]
        openrouter_client=_ManagementKeyOpenRouter(),  # type: ignore[arg-type]
    )
    for _ in range(3):
        try:
            gateway.chat(system_prompt="s", user_message="u")
        except OpenRouterError:
            pass
    assert _ManagementKeyOpenRouter.calls == 1  # setelah ditolak, tidak dicoba lagi


class _GeminiFailingForMedical:
    """Gemini yang gagal hanya untuk Medical AI. Agen lain dan sintesis berhasil."""

    def chat(self, *, system_prompt, **_kwargs):
        if system_prompt.startswith("You are Medical AI"):
            raise GeminiError("Gemini HTTP 503: SECRET-PROVIDER-DETAIL", retryable=True)
        if "Main Control Agent" in system_prompt:
            return GeminiResponse(
                json.dumps(
                    {
                        "summary": "Ringkas.",
                        "daily_calorie_target_kcal": 2000,
                        "daily_protein_target_g": 90,
                        "today_plan": {"nutrition": [], "movement": [], "habit": []},
                    }
                ),
                "m",
            )
        return GeminiResponse("Pertimbangan auditabel\n- a\n\nRingkasan utama\nBerikan porsi kecil.", "m")


def test_unavailable_agent_never_leaks_provider_errors_to_the_user():
    gateway = LLMGateway(gemini_client=_GeminiFailingForMedical(), openrouter_client=None)  # type: ignore[arg-type]
    plan = HabitFitCoordinator(client=gateway).create_daily_plan(
        profile={"age": 22, "sex": "male", "height_cm": 170, "weight_kg": 72, "goal": "x"},
        daily_context={},
    )
    medical = next(item for item in plan["deliberation_feed"] if item["agent"] == "Medical AI")
    assert medical["tag"] == "Tidak tersedia"
    assert medical["summary"] == UNAVAILABLE_SUMMARY
    assert plan["agent_status"]["Medical AI"] == "unavailable"
    assert "SECRET-PROVIDER-DETAIL" not in json.dumps(plan, ensure_ascii=False)
    assert "OpenRouter" not in json.dumps(plan["deliberation_feed"], ensure_ascii=False)
