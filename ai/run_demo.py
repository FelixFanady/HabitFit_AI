"""Run a local HabitFit AI consultation from JSON input."""

from __future__ import annotations

import json
from pathlib import Path
import sys
from typing import Any

if __package__:
    from .habitfit import HabitFitCoordinator
    from .input_contract import InputValidationError, validate_payload
    from .openrouter_client import OpenRouterError
else:
    # Supports: cd ai; python .\run_demo.py ...
    project_root = str(Path(__file__).resolve().parents[1])
    if project_root not in sys.path:
        sys.path.insert(0, project_root)
    from ai.habitfit import HabitFitCoordinator
    from ai.input_contract import InputValidationError, validate_payload
    from ai.openrouter_client import OpenRouterError


def load_payload(arguments: list[str]) -> dict[str, Any]:
    """Read inline JSON or a JSON file, with a file recommended for PowerShell."""
    if len(arguments) == 3 and arguments[1] == "--input":
        return json.loads(Path(arguments[2]).read_text(encoding="utf-8"))
    if len(arguments) == 2:
        return json.loads(arguments[1])
    raise ValueError("invalid arguments")


def usage() -> str:
    return (
        "Usage:\n"
        "  python .\\run_demo.py --input .\\demo_input.json\n"
        "  python -m ai.run_demo --input .\\ai\\demo_input.json\n"
        "  python -m ai.run_demo '<valid JSON>'"
    )


def main() -> int:
    try:
        payload = validate_payload(load_payload(sys.argv))
    except (OSError, ValueError, json.JSONDecodeError, InputValidationError) as error:
        print(f"HabitFit input error: {error}\n\n{usage()}", file=sys.stderr)
        return 2

    try:
        plan = HabitFitCoordinator().create_daily_plan(
            profile=payload["profile"],
            daily_context=payload["daily_context"],
        )
    except OpenRouterError as error:
        print(f"HabitFit error: {error}", file=sys.stderr)
        return 1
    print(json.dumps(plan, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
