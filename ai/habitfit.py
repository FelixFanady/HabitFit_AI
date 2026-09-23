"""HabitFit main AI coordinator for five specialized health agents."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import asdict, dataclass
import json
from time import perf_counter
from typing import Any

from .agent_base import SpecialistAgent
from .openrouter_client import ChatResponse, OpenRouterClient, OpenRouterError
from .subagents.behavioral_ai import AGENT as BEHAVIORAL_AGENT
from .subagents.fitness_ai import AGENT as FITNESS_AGENT
from .subagents.medical_ai import AGENT as MEDICAL_AGENT
from .subagents.nutrition_ai import AGENT as NUTRITION_AGENT
from .subagents.progress_ai import AGENT as PROGRESS_AGENT


@dataclass
class AgentResult:
    agent: str
    status: str
    response: str
    model_used: str | None = None
    latency_ms: int | None = None


class HabitFitCoordinator:
    """Safety-first main controller for five specialized OpenRouter agents."""

    medical_agent = MEDICAL_AGENT
    downstream_agents: tuple[SpecialistAgent, ...] = (
        NUTRITION_AGENT,
        FITNESS_AGENT,
        BEHAVIORAL_AGENT,
        PROGRESS_AGENT,
    )
    agents: tuple[SpecialistAgent, ...] = (medical_agent, *downstream_agents)

    def __init__(self, client: OpenRouterClient | None = None) -> None:
        self.client = client or OpenRouterClient.from_environment()

    def _consult_agent(
        self,
        agent: SpecialistAgent,
        profile: dict[str, Any],
        daily_context: dict[str, Any],
    ) -> AgentResult:
        started_at = perf_counter()
        try:
            completion: ChatResponse = self.client.chat(
                system_prompt=agent.system_prompt,
                user_message=agent.build_user_message(profile, daily_context),
                models=self.client.models_for(agent.model_env_key),
            )
            return AgentResult(
                agent=agent.name,
                status="ok",
                response=completion.content,
                model_used=completion.model_used,
                latency_ms=round((perf_counter() - started_at) * 1000),
            )
        except OpenRouterError as error:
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
        # These calls are independent after the medical boundary has been established.
        with ThreadPoolExecutor(max_workers=len(self.downstream_agents)) as executor:
            futures = {
                executor.submit(self._consult_agent, agent, profile, safety_context): agent.name
                for agent in self.downstream_agents
            }
            for future in as_completed(futures):
                result = future.result()
                results_by_name[result.agent] = result
        return [results_by_name[agent.name] for agent in self.agents]

    def create_daily_plan(
        self, profile: dict[str, Any], daily_context: dict[str, Any]
    ) -> dict[str, Any]:
        total_started_at = perf_counter()
        specialist_results = self.consult_specialists(profile, daily_context)
        specialist_stage_ms = round((perf_counter() - total_started_at) * 1000)
        available = [result for result in specialist_results if result.status == "ok"]
        if not available:
            raise OpenRouterError("Semua specialist agent tidak tersedia; rencana tidak dibuat.")

        evidence = json.dumps([asdict(result) for result in specialist_results], ensure_ascii=False)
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
pipe-delimited rows, grids, or long copied paragraphs. Keep `summary` to 2 sentences;
limit `safety_notes` to 4 items; limit each `today_plan` category to 3 concise actions;
limit `tracking` to 5 items and `questions` to 3 high-value questions. The complete
synthesis should stay below 450 Indonesian words.

Return valid JSON only with these keys:
- summary: string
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
        completion = self.client.chat(
            system_prompt=synthesis_prompt,
            user_message=user_message,
            models=self.client.models_for("OPENROUTER_HABITFIT_MODEL"),
            temperature=0.15,
        )
        synthesis_ms = round((perf_counter() - synthesis_started_at) * 1000)
        try:
            plan: dict[str, Any] = json.loads(completion.content)
        except json.JSONDecodeError:
            plan = {
                "summary": completion.content,
                "format_warning": "Model did not return valid JSON.",
            }

        # Place specialist rationale first so it can be reviewed before HabitFit's summary.
        agent_reasoning = {
            result.agent: {
                "status": result.status,
                "model_used": result.model_used,
                "latency_ms": result.latency_ms,
                "auditable_rationale": result.response,
            }
            for result in specialist_results
        }
        return {
            "agent_reasoning": agent_reasoning,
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
        }
