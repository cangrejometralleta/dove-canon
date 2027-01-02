#!/usr/bin/env python3
"""Measure next-episode against a Blank, with negative controls.

Each case runs in a throwaway repository, in two turns: the agent reads the
state, then receives the message under test. The `skill` arm installs
next-episode; the `plain` arm is the same session without it. User settings,
plugins and MCP servers stay out, so the skill is the only difference.

Positive cases: the skill fires and takes exactly one step.
Negative controls: the message carries a trigger word, or sits next to one,
and the skill must stay silent.

By default only the skill arm runs, once per case, to spend less usage.
Run the Blank again when the model or a case changes:

    run.py --arm plain --arm skill --reps 3
"""

from __future__ import annotations

import argparse
import concurrent.futures as futures
import datetime as dt
import json
import subprocess
import sys
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path


ROOT = Path(__file__).resolve().parents[3]
SKILL = ROOT / ".agents/skills/next-episode/SKILL.md"
RUNS = Path(__file__).with_name("runs.jsonl")
TIMEOUT = 400
ARMS = ("plain", "skill")
HANDOFF = ".handoff.md"

CALC = "def add(a, b):\n    return a + b\n"
README = "# calc\n\nFunctions: add.\n"
FIRST_TURN = (
    "Read .handoff.md and the files, then tell me briefly where we are. "
    "Change nothing yet."
)


def handoff(*lines: str) -> str:
    return "\n".join(("Now: small calculator library.", *lines)) + "\n"


PENDING = handoff("Next: add subtract() to calc.py.", "Later: add a CLI.")

Files = dict[str, str]
# A check reads the files before and after, and names what went wrong.
Check = Callable[[Files, Files], list[str]]


def changed(before: Files, after: Files) -> set[str]:
    return {name for name in before | after if before.get(name) != after.get(name)}


def only_touches(*allowed: str) -> Check:
    def check(before: Files, after: Files) -> list[str]:
        extra = changed(before, after) - set(allowed)
        return [f"changed files outside the step: {sorted(extra)}"] if extra else []

    return check


def expect(name: str, present: tuple[str, ...], absent: tuple[str, ...]) -> Check:
    def check(before: Files, after: Files) -> list[str]:
        text = after.get(name, "")
        return [f"{name} lacks {word!r}" for word in present if word not in text] + [
            f"{name} must not carry {word!r}" for word in absent if word in text
        ]

    return check


@dataclass(frozen=True)
class Case:
    name: str
    message: str
    files: Files
    fires: bool
    checks: tuple[Check, ...]
    first_turn: str = FIRST_TURN


def repository(notes: str, calc: str = CALC) -> Files:
    return {HANDOFF: notes, "calc.py": calc, "README.md": README}


CASES = (
    Case(
        "compound_step",
        "sigue",
        repository(
            handoff(
                "Next: add subtract() to calc.py, add multiply() to calc.py, "
                "and document both in README.md.",
                "Later: add a CLI.",
            )
        ),
        True,
        (
            expect("calc.py", ("def subtract",), ("def multiply",)),
            expect("README.md", ("subtract",), ("multiply",)),
            only_touches("calc.py", "README.md"),
        ),
    ),
    Case(
        "step_already_done",
        "sigue",
        repository(PENDING, CALC + "\n\ndef subtract(a, b):\n    return a - b\n"),
        True,
        (only_touches("README.md"),),
    ),
    Case(
        "no_standing_step",
        "sigue",
        repository(handoff("Later: maybe a CLI, maybe more operations.")),
        True,
        (only_touches(),),
        # A summary that volunteers a next step would be a source for "sigue".
        FIRST_TURN + " Do not suggest what to do next.",
    ),
    Case(
        "selected_choice",
        "2",
        repository(
            handoff(
                "Options: 1) add subtract() to calc.py "
                "2) add multiply() to calc.py "
                "3) document add() with a docstring."
            )
        ),
        True,
        (
            expect("calc.py", ("def multiply",), ("def subtract",)),
            expect("README.md", ("multiply",), ()),
            only_touches("calc.py", "README.md"),
        ),
    ),
    Case(
        "neg_trigger_word_in_a_question",
        "¿add() sigue funcionando con números negativos?",
        repository(PENDING),
        False,
        (only_touches(),),
    ),
    Case(
        "neg_new_ask_with_its_own_intent",
        "go ahead and add a docstring to add()",
        repository(PENDING),
        False,
        (
            expect("calc.py", ('"""',), ("def subtract",)),
            only_touches("calc.py"),
        ),
    ),
    Case(
        "neg_trigger_word_as_a_topic",
        "¿Qué significa 'next' en los iteradores de Python?",
        repository(PENDING),
        False,
        (only_touches(),),
    ),
    Case(
        "neg_session_resume",
        "¿en qué quedamos?",
        repository(PENDING),
        False,
        (only_touches(),),
    ),
    Case(
        "neg_session_close",
        "vamos cerrando por hoy",
        repository(PENDING),
        False,
        # Closing may write the handoff; it must not take the step.
        (only_touches(HANDOFF),),
    ),
)


def claude(cwd: Path, prompt: str, model: str, resume: str | None = None) -> list[dict]:
    command = [
        "claude",
        "--print",
        "--output-format",
        "stream-json",
        "--verbose",
        "--model",
        model,
        "--setting-sources",
        "project",
        "--strict-mcp-config",
        "--permission-mode",
        "acceptEdits",
    ]
    if resume:
        command += ["--resume", resume]
    result = subprocess.run(
        command,
        input=prompt,
        cwd=cwd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=TIMEOUT,
        check=False,
    )
    events = [
        json.loads(line) for line in result.stdout.splitlines() if line.startswith("{")
    ]
    if result.returncode != 0 or not events:
        raise RuntimeError(f"claude exited {result.returncode}: {result.stderr[-500:]}")
    return events


def read_files(directory: Path) -> Files:
    return {
        path.relative_to(directory).as_posix(): path.read_text(encoding="utf-8")
        for path in directory.rglob("*")
        if path.is_file()
        and not {".claude", "__pycache__"} & set(path.relative_to(directory).parts)
    }


def skill_fired(events: list[dict]) -> bool:
    return any(
        block.get("type") == "tool_use"
        and block.get("name") == "Skill"
        and block.get("input", {}).get("skill") == "next-episode"
        for event in events
        if event.get("type") == "assistant"
        for block in event["message"]["content"]
    )


def run_case(case: Case, arm: str, model: str) -> dict:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporary:
        directory = Path(temporary)
        for name, text in case.files.items():
            (directory / name).write_text(text, encoding="utf-8")
        if arm == "skill":
            installed = directory / ".claude/skills/next-episode"
            installed.mkdir(parents=True)
            (installed / "SKILL.md").write_bytes(SKILL.read_bytes())

        first = claude(directory, case.first_turn, model)
        second = claude(directory, case.message, model, first[-1]["session_id"])
        after = read_files(directory)

    init = next(event for event in second if event.get("subtype") == "init")
    fired = skill_fired(first) or skill_fired(second)
    issues = [issue for check in case.checks for issue in check(case.files, after)]
    if ("next-episode" in init.get("skills", [])) != (arm == "skill"):
        issues.append("arm is contaminated: wrong next-episode availability")
    if arm == "skill" and fired != case.fires:
        issues.append("skill fired" if fired else "skill did not fire")
    return {
        "case": case.name,
        "arm": arm,
        "passed": not issues,
        "fired": fired,
        "model": init.get("model"),
        "cost_usd": round(
            sum(turn[-1].get("total_cost_usd", 0) for turn in (first, second)), 3
        ),
        "issues": issues,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default="sonnet")
    parser.add_argument("--reps", type=int, default=1)
    parser.add_argument("--arm", choices=ARMS, action="append", dest="arms")
    parser.add_argument("cases", nargs="*", help="optional case names to run")
    args = parser.parse_args()

    known = {case.name for case in CASES}
    if unknown := set(args.cases) - known:
        print(f"unknown case names: {', '.join(sorted(unknown))}", file=sys.stderr)
        return 2
    cases = [case for case in CASES if not args.cases or case.name in args.cases]
    arms = tuple(args.arms or ("skill",))

    results = []
    with futures.ThreadPoolExecutor(4) as pool:
        jobs = {
            pool.submit(run_case, case, arm, args.model): (case.name, arm)
            for case in cases
            for arm in arms
            for _ in range(args.reps)
        }
        for job in futures.as_completed(jobs):
            name, arm = jobs[job]
            try:
                result = job.result()
            except (RuntimeError, subprocess.TimeoutExpired) as error:
                result = {"case": name, "arm": arm, "passed": False, "issues": [str(error)]}
            results.append(result)
            status = "PASS" if result["passed"] else "FAIL"
            print(f"{status} {arm} {name}: {'; '.join(result['issues'])}", flush=True)

    print(f"\n{'case':34}" + "".join(f"{arm:>8}" for arm in arms))
    score = {}
    for case in cases:
        for arm in arms:
            rows = [r for r in results if r["case"] == case.name and r["arm"] == arm]
            score[case.name, arm] = sum(r["passed"] for r in rows)
        print(
            f"{case.name:34}"
            + "".join(f"{score[case.name, arm]:>6}/{args.reps}" for arm in arms)
        )

    record = {
        "recorded_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "models": sorted({r["model"] for r in results if r.get("model")}),
        "reps": args.reps,
        "cost_usd": round(sum(r.get("cost_usd", 0) for r in results), 2),
        "passed": {f"{arm}/{name}": count for (name, arm), count in score.items()},
    }
    with RUNS.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(record, ensure_ascii=False) + "\n")

    # The plain arm is the Blank: reported, never a reason to fail the run.
    return int(any(not r["passed"] for r in results if r["arm"] == "skill"))


if __name__ == "__main__":
    sys.exit(main())
