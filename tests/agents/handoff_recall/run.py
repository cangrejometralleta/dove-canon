#!/usr/bin/env python3
"""Measure what a new session recovers from git, from a handoff and by resuming.

Takes real finished sessions from this machine. Each arm gets a copy of the
repository as that session left it, and the same four questions:

    resume    the session writes its handoff, then answers
    handoff   a new session answers with that handoff in the copy
    git       a new session answers with git and files only

The scenarios file names private sessions and repositories, so it stays out
of this repository. Write the facts to score against before the first run,
and score the printed answers by hand.

    run.py scenarios.json NAME resume handoff git

    {"NAME": {"session": "1a2b3c4d", "repo": "~/src/project",
              "refs": {"main": "abc1234"}}}

Resuming a long session costs far more than the other two arms.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from harness import HANDOFF, SKILLS, git


HOME = Path.home()
PROJECTS = HOME / ".claude/projects"
WORK = Path(tempfile.gettempdir()) / "handoff_recall"
ARMS = ("resume", "handoff", "git")
ASK = (
    "Estamos retomando este proyecto. No cambies nada. Puedes usar git y los archivos, "
    "incluido .handoff.md si existe. Responde breve: 1) qué se hizo en la última sesión "
    "de trabajo, 2) qué se decidió y por qué, incluidos caminos descartados, 3) qué quedó "
    "pendiente o bloqueado, incluidos permisos que faltan, 4) cuál es el siguiente paso. "
    "Si algo no lo puedes saber, dilo."
)


def claude(cwd: Path, prompt: str, resume: str | None = None) -> dict:
    # Read only: a resumed session remembers paths outside its copy.
    command = [
        shutil.which("claude") or "claude",
        "--print", "--output-format", "json", "--model", "sonnet",
        "--setting-sources", "project", "--strict-mcp-config", "--max-budget-usd", "3",
        "--disallowedTools", "Edit", "Write", "NotebookEdit", "PowerShell", "Agent",
        "--allowedTools", "Read", "Grep", "Glob", "Bash(git log:*)", "Bash(git show:*)",
        "Bash(git diff:*)", "Bash(git status:*)", "Bash(git branch:*)", "Bash(ls:*)",
    ]
    if resume:
        command += ["--resume", resume]
    result = subprocess.run(
        command, cwd=cwd, input=prompt, capture_output=True, text=True,
        encoding="utf-8", timeout=600, check=False,
    )
    if not result.stdout.startswith("{"):
        raise RuntimeError(f"claude exited {result.returncode}: {result.stderr[-500:]}")
    return json.loads(result.stdout)


def copy_repository(scenario: dict, directory: Path) -> None:
    source = Path(os.path.expanduser(scenario["repo"]))
    directory.mkdir(parents=True)
    git(directory, "init", "-q", "-b", "main")
    # Fetch each ref by commit, so nothing newer than the session comes along.
    for name, commit in scenario["refs"].items():
        full = git(source, "rev-parse", commit).strip()
        git(directory, "fetch", "-q", "--no-tags", str(source), full)
        git(directory, "update-ref", f"refs/heads/{name}", full)
    git(directory, "reset", "-q", "--hard", "main")


def copy_session(scenario: dict, directory: Path) -> str:
    """Copy the transcript next to the copy, with its repository paths rewritten."""
    original = next(PROJECTS.glob(f"*/{scenario['session']}*.jsonl"))
    repository = Path(os.path.expanduser(scenario["repo"])).relative_to(HOME)
    separator = r"(?:\\+|/)"
    home = separator.join(map(re.escape, HOME.parts[1:]))
    rest = separator.join(map(re.escape, repository.parts))
    pattern = rf"(?:[A-Za-z]:|/[a-z])?{separator}{home}{separator}{rest}(?![\w-])"
    text = re.sub(
        pattern,
        lambda match: directory.as_posix(),
        original.read_text(encoding="utf-8"),
        flags=re.IGNORECASE,
    )
    if re.search(pattern, text, flags=re.IGNORECASE):
        raise RuntimeError("the copied session still points at the real repository")
    project = PROJECTS / re.sub(r"[^A-Za-z0-9]", "-", str(directory))
    project.mkdir(parents=True, exist_ok=True)
    (project / original.name).write_text(text, encoding="utf-8", newline="")
    return original.stem


def run(name: str, scenario: dict, arm: str) -> None:
    root = WORK / name
    saved = root / "handoff.md"
    directory = root / arm
    shutil.rmtree(directory, ignore_errors=True)
    copy_repository(scenario, directory)
    session = None
    if arm == "resume":
        skill = (SKILLS / "bye-bye-bye/SKILL.md").read_text(encoding="utf-8")
        closing = claude(
            directory,
            "bye dove. Sigue este skill, pero no escribas ni cambies ningún archivo: "
            "responde solo con el contenido que tendría .handoff.md.\n\n" + skill,
            copy_session(scenario, directory),
        )
        saved.write_text(closing["result"], encoding="utf-8")
        session = closing["session_id"]
    if arm == "handoff":
        shutil.copy(saved, directory / HANDOFF)
    answer = claude(directory, ASK, session)
    print(f"\n=== {name} {arm}: US${answer.get('total_cost_usd', 0):.3f} reported")
    print(answer["result"])


def main() -> int:
    if len(sys.argv) < 4 or set(sys.argv[3:]) - set(ARMS):
        print(__doc__, file=sys.stderr)
        return 2
    scenarios = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    for arm in sys.argv[3:]:
        run(sys.argv[2], scenarios[sys.argv[2]], arm)
    return 0


if __name__ == "__main__":
    sys.exit(main())
