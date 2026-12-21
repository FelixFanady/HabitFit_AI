"""HabitFit main AI coordinator for five specialized health agents."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import asdict, dataclass
import json
import logging
import re
from time import perf_counter
from typing import Any

from . import coach
from . import rag_chat
from .agent_base import SpecialistAgent
from .llm_gateway import GatewayResponse, LLMGateway
from .openrouter_client import ChatResponse, OpenRouterClient, OpenRouterError
from .safety import apply_safety_guard, guard_food_result
from .meals import normalize_meal_suggestions
from .schedule import normalize_weekly_schedule
from .summary import coordinator_message, extract_summary, normalize_keywords
from .subagents.behavioral_ai import AGENT as BEHAVIORAL_AGENT
from .subagents.fitness_ai import AGENT as FITNESS_AGENT
from .subagents.medical_ai import AGENT as MEDICAL_AGENT
from .subagents.nutrition_ai import AGENT as NUTRITION_AGENT
from .subagents.progress_ai import AGENT as PROGRESS_AGENT


logger = logging.getLogger("habitfit.ai")
UNAVAILABLE_RATIONALE = "Agen ini sedang tidak tersedia, jadi dilewati pada konsultasi ini."
UNAVAILABLE_SUMMARY = "Belum tersedia saat ini, dilewati."


@dataclass
class AgentResult:
    agent: str
    status: str
    response: str
    model_used: str | None = None
    latency_ms: int | None = None
    provider_used: str | None = None
    fallback_triggered: bool = False
    fallback_reason: str | None = None


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL)
    if fence_match:
        return fence_match.group(1).strip()
    return cleaned


class HabitFitCoordinator:
    """Safety-first main controller for five specialized health agents."""

    medical_agent = MEDICAL_AGENT
    downstream_agents: tuple[SpecialistAgent, ...] = (
        NUTRITION_AGENT,
        FITNESS_AGENT,
        BEHAVIORAL_AGENT,
        PROGRESS_AGENT,
    )
    agents: tuple[SpecialistAgent, ...] = (medical_agent, *downstream_agents)
    _agents_by_key: dict[str, SpecialistAgent] = {
        "medical": MEDICAL_AGENT,
        "medical ai": MEDICAL_AGENT,
        "nutrition": NUTRITION_AGENT,
        "nutrition ai": NUTRITION_AGENT,
        "fitness": FITNESS_AGENT,
        "fitness ai": FITNESS_AGENT,
        "behavioral": BEHAVIORAL_AGENT,
        "behavioral ai": BEHAVIORAL_AGENT,
        "progress": PROGRESS_AGENT,
        "progress ai": PROGRESS_AGENT,
    }

    def __init__(self, client: LLMGateway | OpenRouterClient | None = None) -> None:
        self.client: LLMGateway | OpenRouterClient = client or LLMGateway.from_environment()

    def _call_chat(
        self,
        *,
        system_prompt: str,
        user_message: str,
        model_env_key: str,
        temperature: float = 0.25,
        response_mime_type: str | None = None,
    ) -> GatewayResponse:
        if isinstance(self.client, LLMGateway):
            return self.client.chat(
                system_prompt=system_prompt,
                user_message=user_message,
                model_env_key=model_env_key,
                temperature=temperature,
                response_mime_type=response_mime_type,
            )
        completion: ChatResponse = self.client.chat(
            system_prompt=system_prompt,
            user_message=user_message,
            models=self.client.models_for(model_env_key),
            temperature=temperature,
        )
        return GatewayResponse(
            content=completion.content,
            model_used=completion.model_used,
            provider_used="openrouter",
            fallback_triggered=False,
        )

    def _consult_agent(
        self,
        agent: SpecialistAgent,
        profile: dict[str, Any],
        daily_context: dict[str, Any],
    ) -> AgentResult:
        started_at = perf_counter()
        try:
            completion = self._call_chat(
                system_prompt=agent.system_prompt,
                user_message=agent.build_user_message(profile, daily_context),
                model_env_key=agent.model_env_key,
            )
            return AgentResult(
                agent=agent.name,
                status="ok",
                response=completion.content,
                model_used=completion.model_used,
                latency_ms=round((perf_counter() - started_at) * 1000),
                provider_used=completion.provider_used,
                fallback_triggered=completion.fallback_triggered,
                fallback_reason=completion.fallback_reason,
            )
        except OpenRouterError as error:
            # Detail error hanya untuk log server. Pengguna tidak boleh melihat pesan provider.
            logger.warning("%s tidak tersedia: %s", agent.name, error)
            return AgentResult(
                agent=agent.name,
                status="unavailable",
                response=str(error),
                latency_ms=round((perf_counter() - started_at) * 1000),
            )

    def consult_specialists(
        self, profile: dict[str, Any], daily_context: dict[str, Any]
    ) -> list[AgentResult]:
        """Run medical screening first, then independent agents in parallel."""
        medical_result = self._consult_agent(self.medical_agent, profile, daily_context)
        safety_context = dict(daily_context)
        if medical_result.status == "ok":
            safety_context["medical_safety_boundary"] = medical_result.response
        else:
            safety_context["medical_safety_boundary"] = (
                "Medical AI tidak tersedia. Berikan saran umum dan konservatif saja; "
                "jangan merekomendasikan perubahan intensif atau mengabaikan gejala."
            )

        results_by_name = {medical_result.agent: medical_result}
        with ThreadPoolExecutor(max_workers=len(self.downstream_agents)) as executor:
            futures = {
                executor.submit(self._consult_agent, agent, profile, safety_context): agent.name
                for agent in self.downstream_agents
            }
            for future in as_completed(futures):
                result = future.result()
                results_by_name[result.agent] = result
        return [results_by_name[agent.name] for agent in self.agents]

    def consult_single_agent(
        self,
        agent_key: str,
        profile: dict[str, Any],
        daily_context: dict[str, Any],
    ) -> dict[str, Any]:
        """Consult a single specialist agent; raises OpenRouterError if unavailable so callers can retry."""
        agent = self._agents_by_key.get(agent_key.strip().lower())
        if agent is None:
            raise ValueError(f"Agen tidak dikenal: {agent_key}")
        result = self._consult_agent(agent, profile, daily_context)
        if result.status != "ok":
            raise OpenRouterError(result.response, retryable=True)
        domain = agent.name.lower().removesuffix(" ai").strip()
        return {
            "agent": result.agent,
            "domain": domain,
            "tag": "Koreksi" if result.agent == "Medical AI" else "Usulan",
            "summary": extract_summary(result.response),
            "auditable_rationale": result.response,
            "status": result.status,
            "provider_used": result.provider_used,
            "model_used": result.model_used,
            "fallback_triggered": result.fallback_triggered,
            "latency_ms": result.latency_ms,
        }

    def synthesize_plan(
        self,
        profile: dict[str, Any],
        daily_context: dict[str, Any],
        specialist_items: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Synthesize a final daily plan from specialist results collected incrementally."""
        total_started_at = perf_counter()
        by_name: dict[str, AgentResult] = {}
        for item in specialist_items:
            name = str(item.get("agent") or "").strip()
            if not name:
                continue
            by_name[name] = AgentResult(
                agent=name,
                status=str(item.get("status") or "ok"),
                response=str(item.get("auditable_rationale") or item.get("response") or ""),
                model_used=item.get("model_used"),
                latency_ms=item.get("latency_ms"),
                provider_used=item.get("provider_used"),
                fallback_triggered=bool(item.get("fallback_triggered", False)),
            )
        ordered = [
            by_name[agent.name]
            if agent.name in by_name
            else AgentResult(agent=agent.name, status="unavailable", response=UNAVAILABLE_RATIONALE)
            for agent in self.agents
        ]
        specialist_stage_ms = sum(r.latency_ms or 0 for r in ordered)
        return self._synthesize_from_results(
            profile,
            daily_context,
            ordered,
            total_started_at=total_started_at,
            specialist_stage_ms=specialist_stage_ms,
        )

    def create_daily_plan(
        self, profile: dict[str, Any], daily_context: dict[str, Any]
    ) -> dict[str, Any]:
        total_started_at = perf_counter()
        specialist_results = self.consult_specialists(profile, daily_context)
        specialist_stage_ms = round((perf_counter() - total_started_at) * 1000)
        return self._synthesize_from_results(
            profile,
            daily_context,
            specialist_results,
            total_started_at=total_started_at,
            specialist_stage_ms=specialist_stage_ms,
        )

    def _synthesize_from_results(
        self,
        profile: dict[str, Any],
        daily_context: dict[str, Any],
        specialist_results: list[AgentResult],
        *,
        total_started_at: float,
        specialist_stage_ms: int,
    ) -> dict[str, Any]:
        available = [result for result in specialist_results if result.status == "ok"]
        if not available:
            reasons = "; ".join(f"{r.agent}: {r.response}" for r in specialist_results)
            raise OpenRouterError(f"Semua specialist agent tidak tersedia; {reasons}")

        evidence_items = []
        for result in specialist_results:
            item = asdict(result)
            if result.status != "ok":
                item["response"] = UNAVAILABLE_RATIONALE  # jangan teruskan pesan error provider ke LLM
            evidence_items.append(item)
        evidence = json.dumps(evidence_items, ensure_ascii=False)
        synthesis_prompt = """You are HabitFit, the Main Control Agent for a multi-agent
healthy-lifestyle platform. Reconcile specialist outputs into one safe, personalized,
actionable Indonesian daily plan. Medical safety has highest priority, followed by
sustainability and user constraints. If Medical AI is unavailable, state that the plan
is general wellbeing guidance rather than medically cleared. Do not present a
specialist's uncertain claim as fact; identify conflicts and missing information. Do
not diagnose, prescribe drugs, or promise outcomes.

The user will see each specialist's auditable rationale before this synthesis. Use all
available specialist findings, resolve conflicts in favor of medical safety, and make
clear what information remains uncertain. Do not request or reveal private hidden
chain-of-thought. Do not repeat every specialist recommendation; consolidate overlaps
and keep only actions that matter today.

Formatting is mandatory even inside JSON strings: do not use Markdown tables,
pipe-delimited rows, grids, or long copied paragraphs. `summary` is the Coordinator AI
message on the user's home screen: exactly 1 complete, warm Indonesian sentence that
speaks to the user as "kamu", 8 to 16 words, naming today's 1 or 2 most important actions
in everyday words, for example "Hari ini fokus makan teratur 4 kali dan jalan kaki 30 menit."
Do not use medical jargon, disclaimers, or generic advice such as "konsultasi medis
bertahap"; mention a doctor only when Medical AI flagged a symptom that needs one. Each `keywords` value is a keyword phrase of at most 4 words (not a sentence) that names the main point of that area, for example "Defisit kecil, protein tinggi" or "Jogging ringan 30 menit";
limit `safety_notes` to 4 items; limit each `today_plan` category to 3 concise actions;
limit `tracking` to 5 items and `questions` to 3 high-value questions. The complete
synthesis should stay below 450 Indonesian words.

Return valid JSON only with these keys:
- summary: string
- keywords: {nutrition: string, safety: string, movement: string, habit: string, progress: string}
- meal_suggestions: {name: string (max 5 words), calories_kcal: integer, protein_g: number}[]
  (3 to 5 concrete Indonesian meals taken from the Nutrition AI result; they must respect the allergies and the Medical AI safety boundary, and together help reach the daily protein target)
- weekly_schedule: {day: "Senin"|"Selasa"|"Rabu"|"Kamis"|"Jumat"|"Sabtu"|"Minggu", title: string (max 4 words), time: "HH:MM", duration_minutes: integer, type: "run"|"bike"|"strength"}[]
  (the Fitness AI weekly exercise plan: 2 to 5 sessions on different days, safe for the user's conditions and busiest time, based on the Fitness AI result)
- daily_calorie_target_kcal: integer
- daily_protein_target_g: integer
- medical_veto_triggered: boolean
- medical_adjustment_note: string
- safety_notes: string[]
- today_plan: {nutrition: string[], movement: string[], habit: string[]}
- tracking: string[]
- questions: string[]
"""
        user_message = (
            f"PROFILE:\n{json.dumps(profile, ensure_ascii=False)}\n\n"
            f"DAILY_CONTEXT:\n{json.dumps(daily_context, ensure_ascii=False)}\n\n"
            f"SPECIALIST_RESULTS:\n{evidence}"
        )
        synthesis_started_at = perf_counter()
        completion = self._call_chat(
            system_prompt=synthesis_prompt,
            user_message=user_message,
            model_env_key="OPENROUTER_HABITFIT_MODEL",
            temperature=0.15,
            response_mime_type="application/json",
        )
        synthesis_ms = round((perf_counter() - synthesis_started_at) * 1000)
        try:
            parsed_plan = json.loads(_strip_json_fences(completion.content))
            if not isinstance(parsed_plan, dict):
                raise ValueError("Synthesis JSON is not an object.")
            plan: dict[str, Any] = parsed_plan
        except (json.JSONDecodeError, ValueError):
            plan = {
                "summary": completion.content,
                "format_warning": "Model did not return valid JSON.",
            }

        if isinstance(plan.get("summary"), str):
            plan["summary"] = coordinator_message(plan["summary"])
        plan["keywords"] = normalize_keywords(plan.get("keywords"))
        plan["weekly_schedule"] = normalize_weekly_schedule(plan.get("weekly_schedule"))
        plan["meal_suggestions"] = normalize_meal_suggestions(
            plan.get("meal_suggestions"), profile.get("food_allergies")
        )

        agent_reasoning = {
            result.agent: {
                "status": result.status,
                "provider_used": result.provider_used,
                "model_used": result.model_used,
                "fallback_triggered": result.fallback_triggered,
                "latency_ms": result.latency_ms,
                "auditable_rationale": result.response if result.status == "ok" else UNAVAILABLE_RATIONALE,
            }
            for result in specialist_results
        }

        deliberation_feed = [
            {
                "agent": result.agent,
                "tag": (
                    "Tidak tersedia"
                    if result.status != "ok"
                    else "Koreksi" if result.agent == "Medical AI" else "Usulan"
                ),
                "summary": extract_summary(result.response) if result.status == "ok" else UNAVAILABLE_SUMMARY,
                "status": result.status,
                "provider_used": result.provider_used,
                "model_used": result.model_used,
                "latency_ms": result.latency_ms,
            }
            for result in specialist_results
        ]

        final_plan = {
            "agent_reasoning": agent_reasoning,
            "deliberation_feed": deliberation_feed,
            "execution_metrics": {
                "specialist_stage_ms": specialist_stage_ms,
                "habitfit_synthesis_ms": synthesis_ms,
                "total_ms": round((perf_counter() - total_started_at) * 1000),
                "note": (
                    "Medical AI berjalan lebih dulu; empat agen lain berjalan paralel; "
                    "HabitFit kemudian membuat sintesis akhir."
                ),
            },
            **plan,
            "agent_status": {result.agent: result.status for result in specialist_results},
            "agent_models": {
                **{result.agent: result.model_used for result in specialist_results},
                "HabitFit": completion.model_used,
            },
            "agent_providers": {
                **{result.agent: result.provider_used for result in specialist_results},
                "HabitFit": completion.provider_used,
            },
            "fallback_triggered": any(
                r.fallback_triggered for r in specialist_results
            )
            or completion.fallback_triggered,
        }
        # Batas keras deterministik: kalori, protein, dan alergen tidak boleh bergantung pada LLM saja.
        guarded = apply_safety_guard(final_plan, profile)
        if guarded.get("safety_adjustments"):
            guarded["keywords"] = {**guarded.get("keywords", {}), "safety": "Dikoreksi penjaga keamanan"}
        return guarded

    def generate_workout(self, *, routine: Any, profile: dict[str, Any]) -> dict[str, Any]:
        """Sesi latihan terpandu dari Fitness AI untuk satu jadwal mingguan."""
        return coach.generate_workout(self._call_chat, routine, profile)

    def generate_daily_meals(
        self,
        *,
        profile: dict[str, Any],
        date: str,
        targets: dict[str, Any],
        avoid: list[str],
    ) -> dict[str, Any]:
        """Menu harian dari Nutrition AI, disaring alergen secara deterministik."""
        return coach.generate_daily_meals(
            self._call_chat, profile, date=date, targets=targets, avoid=avoid
        )

    def generate_weekly_review(
        self,
        *,
        profile: dict[str, Any],
        days: list[dict[str, Any]],
        targets: dict[str, Any],
    ) -> dict[str, Any]:
        """Evaluasi 7 hari terakhir dari Progress AI."""
        return coach.generate_weekly_review(self._call_chat, profile, days=days, targets=targets)

    def chat_with_rag(
        self,
        *,
        message: str,
        history: list[dict[str, str]],
        profile: dict[str, Any],
        user_context: dict[str, Any],
    ) -> dict[str, Any]:
        """Chatbot RAG seputar gym, nutrisi, dan data kesehatan pengguna dengan guardrail ketat."""
        return rag_chat.answer_rag_chat(
            self._call_chat,
            message=message,
            history=history,
            profile=profile,
            user_context=user_context,
        )

    def generate_pantry_meals(
        self,
        *,
        profile: dict[str, Any],
        ingredients: list[str],
        targets: dict[str, Any],
        image_bytes: bytes | None = None,
        mime_type: str = "image/jpeg",
    ) -> dict[str, Any]:
        """Siapkan Menu: saran masakan dari foto isi dapur atau daftar bahan yang diketik."""
        vision = self.client.analyze_food_image if isinstance(self.client, LLMGateway) else None
        return coach.generate_pantry_meals(
            self._call_chat,
            vision,
            profile,
            ingredients=ingredients,
            targets=targets,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )

    def analyze_food_photo(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        profile: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Run Food Vision AI (Nutrition AI + Medical AI safety screening)."""
        if not isinstance(self.client, LLMGateway):
            raise OpenRouterError("Food Vision AI membutuhkan LLMGateway dengan Gemini atau OpenRouter.")

        allergies = (profile or {}).get("food_allergies") or []
        medical_history = (profile or {}).get("medical_history") or []
        diet_prefs = (profile or {}).get("dietary_preferences") or []

        system_prompt = """You are HabitFit Food Vision AI combining Nutrition AI and Medical AI.
Analyze the photo carefully in Indonesian. First determine whether the photo actually shows food or a drink (`is_food`: true or false).
If the photo is NOT food or drink (for example: handwritten notes, documents, objects, people, empty table), set `is_food` to false, `calories_kcal` to 0, `protein_g` to 0, `carbs_g` to 0, `fat_g` to 0, and `food_name` to `"Bukan makanan (<short description>)"`.
If it IS food or drink, estimate dish name, portion, calories (kcal), protein (g), carbs (g), and fat (g), and evaluate safety against the user's allergies and medical conditions (e.g., maag/GERD, hipertensi, diabetes, alergi kacang/seafood).
Never diagnose or invent unseen ingredients; state uncertainty clearly.

Return valid JSON only with keys:
- is_food: boolean
- food_name: string
- estimated_portion: string
- calories_kcal: integer
- protein_g: number
- carbs_g: number
- fat_g: number
- detected_ingredients: string[]
- is_safe: boolean
- medical_safety_status: "safe" | "caution" | "veto"
- medical_warning: string
- nutrition_note: string
"""
        user_prompt = (
            "Identifikasi makanan pada foto ini dan periksa keamanannya terhadap profil pengguna:\n"
            f"- Alergi makanan: {json.dumps(allergies, ensure_ascii=False)}\n"
            f"- Riwayat kondisi medis: {json.dumps(medical_history, ensure_ascii=False)}\n"
            f"- Preferensi diet: {json.dumps(diet_prefs, ensure_ascii=False)}"
        )
        started_at = perf_counter()
        response = self.client.analyze_food_image(
            image_bytes=image_bytes,
            mime_type=mime_type,
            system_prompt=system_prompt,
            user_prompt=user_prompt,
        )
        try:
            parsed = json.loads(_strip_json_fences(response.content))
            if not isinstance(parsed, dict):
                raise ValueError("Food Vision JSON is not an object.")
        except (json.JSONDecodeError, ValueError) as error:
            raise OpenRouterError(
                "Respons Food Vision AI tidak berformat JSON yang valid.", retryable=True
            ) from error
        parsed = guard_food_result(parsed, profile)
        parsed["provider_used"] = response.provider_used
        parsed["model_used"] = response.model_used
        parsed["fallback_triggered"] = response.fallback_triggered
        parsed["latency_ms"] = round((perf_counter() - started_at) * 1000)
        return parsed
