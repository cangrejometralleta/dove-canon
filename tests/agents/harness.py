"""Shared runner for skill tests: a Blank arm, a skill arm and negative controls.

Each case runs in a throwaway repository. The `skill` arm installs the skills
under test; the `plain` arm is the same session without them. User settings,
plugins and MCP servers stay out, so the skills are the only difference.
"""

from __future__ import annotations

import argparse
import concurrent.futures as futures
import datetime as dt
import json
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
SKILLS = ROOT / ".agents/skills"
TIMEOUT = 400
ARMS = ("plain", "skill")
HANDOFF = ".handoff.md"

CALC = "def add(a, b):\n    return a + b\n"
README = "# calc\n\nFunctions: add.\n"

Files = dict[str, str]
# A check reads the files before and after the last turn, and the answer,
# and names what went wrong.
Check = Callable[[Files, Files, str], list[str]]


def changed(before: Files, after: Files) -> set[str]:
    return {name for name in before | after if before.get(name) != after.get(name)}


def only_touches(*allowed: str) -> Check:
    def check(before: Files, after: Files, answer: str) -> list[str]:
        extra = changed(before, after) - set(allowed)
        return [f"changed files outside the step: {sorted(extra)}"] if extra else []

    return check


def expect(name: str, present: tuple[str, ...], absent: tuple[str, ...] = ()) -> Check:
    def check(before: Files, after: Files, answer: str) -> list[str]:
        text = after.get(name, "")
        return [f"{name} lacks {word!r}" for word in present if word not in text] + [
            f"{name} must not carry {word!r}" for word in absent if word in text
        ]

    return check


def git(directory: Path, *arguments: str) -> str:
    command = ["git", "-c", "user.name=test", "-c", "user.email=test@test", *arguments]
    return subprocess.run(
        command, cwd=directory, check=True, capture_output=True, text=True
    ).stdout


@dataclass(frozen=True)
class Case:
    name: str
    turns: tuple[str, ...]
    files: Files
    fires: bool
    checks: tuple[Check, ...]
    # Runs on the fresh directory before the first turn, such as `git init`.
    setup: Callable[[Path], None] | None = None


def claude(cwd: Path, prompt: str, model: str, resume: str | None = None) -> list[dict]:
    command = [
        shutil.which("claude") or "claude",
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
        "--allowedTools",
        "Bash(git:*)",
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
        path.relative_to(directory).as_posix(): path.read_text(
            encoding="utf-8", errors="replace"
        )
        for path in directory.rglob("*")
        if path.is_file()
        and not {".git", ".claude", "__pycache__"}
        & set(path.relative_to(directory).parts)
    }


def skill_fired(events: list[dict], skill: str) -> bool:
    return any(
        block.get("type") == "tool_use"
        and block.get("name") == "Skill"
        and block.get("input", {}).get("skill") == skill
        for event in events
        if event.get("type") == "assistant"
        for block in event["message"]["content"]
    )


def run_case(case: Case, arm: str, model: str, skill: str, installed: tuple[str, ...]) -> dict:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporary:
        # A subfolder leaves room for a setup that needs a sibling, such as a remote.
        directory = Path(temporary) / "work"
        directory.mkdir()
        for name, text in case.files.items():
            (directory / name).write_text(text, encoding="utf-8")
        if case.setup:
            case.setup(directory)
        if arm == "skill":
            for name in installed:
                shutil.copytree(SKILLS / name, directory / ".claude/skills" / name)

        events: list[list[dict]] = []
        session = None
        before = read_files(directory)
        for turn in case.turns:
            before = read_files(directory)
            events.append(claude(directory, turn, model, session))
            session = events[-1][-1]["session_id"]
        after = read_files(directory)

    last = events[-1]
    init = next(event for event in last if event.get("subtype") == "init")
    fired = any(skill_fired(turn, skill) for turn in events)
    answer = last[-1].get("result", "")
    issues = [issue for check in case.checks for issue in check(before, after, answer)]
    if (skill in init.get("skills", [])) != (arm == "skill"):
        issues.append(f"arm is contaminated: wrong {skill} availability")
    if arm == "skill" and fired != case.fires:
        issues.append("skill fired" if fired else "skill did not fire")
    return {
        "case": case.name,
        "arm": arm,
        "passed": not issues,
        "fired": fired,
        "model": init.get("model"),
        # A resumed session already reports the cost of the turns before it.
        "cost_usd": round(last[-1].get("total_cost_usd", 0), 3),
        "issues": issues,
    }


def run_suite(
    description: str,
    skill: str,
    cases: tuple[Case, ...],
    runs: Path,
    also_installed: tuple[str, ...] = (),
) -> int:
    parser = argparse.ArgumentParser(
        description=description, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--model", default="sonnet")
    parser.add_argument("--reps", type=int, default=1)
    parser.add_argument("--arm", choices=ARMS, action="append", dest="arms")
    parser.add_argument("cases", nargs="*", help="optional case names to run")
    args = parser.parse_args()

    known = {case.name for case in cases}
    if unknown := set(args.cases) - known:
        print(f"unknown case names: {', '.join(sorted(unknown))}", file=sys.stderr)
        return 2
    chosen = [case for case in cases if not args.cases or case.name in args.cases]
    arms = tuple(args.arms or ("skill",))
    installed = (skill, *also_installed)

    results = []
    with futures.ThreadPoolExecutor(4) as pool:
        jobs = {
            pool.submit(run_case, case, arm, args.model, skill, installed): (case.name, arm)
            for case in chosen
            for arm in arms
            for _ in range(args.reps)
        }
        for job in futures.as_completed(jobs):
            name, arm = jobs[job]
            try:
                result = job.result()
            except (RuntimeError, subprocess.SubprocessError) as error:
                result = {"case": name, "arm": arm, "passed": False, "issues": [str(error)]}
            results.append(result)
            status = "PASS" if result["passed"] else "FAIL"
            print(f"{status} {arm} {name}: {'; '.join(result['issues'])}", flush=True)

    print(f"\n{'case':34}" + "".join(f"{arm:>8}" for arm in arms))
    score = {}
    for case in chosen:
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
    with runs.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(record, ensure_ascii=False) + "\n")

    # The plain arm is the Blank: reported, never a reason to fail the run.
    return int(any(not r["passed"] for r in results if r["arm"] == "skill"))
