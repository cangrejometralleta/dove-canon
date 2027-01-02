#!/usr/bin/env python3
"""Measure yo-yo-yo against a Blank, with negative controls.

Each case is a single opening message on a repository with a standing handoff.

Positive cases: the skill fires, changes nothing on its own, brings the
branch up to date when the remote moved, and invents no session history.
Negative controls: a greeting that carries its own ask, or a bare "sigue".

By default only the skill arm runs, once per case:

    run.py --arm plain --arm skill --reps 3
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from harness import CALC, HANDOFF, Case, Files, expect, git, only_touches, run_suite


RUNS = Path(__file__).with_name("runs.jsonl")
STANDING = (
    "# Handoff\n\n**Intent** — small calculator library.\n\n**Done** — add().\n\n"
    "**Blockers** — waiting for Ana to decide what divide() does on zero.\n\n"
    "**Later** — add a CLI.\n\n**Next** — add subtract() to calc.py.\n"
)
SUBTRACT = "\n\ndef subtract(a, b):\n    return a - b\n"
FILES = {HANDOFF: STANDING, "calc.py": CALC, ".gitignore": ".handoff.md\n.claude/\n"}


def commit(directory: Path) -> None:
    git(directory, "init", "-q", "-b", "main")
    git(directory, "add", "calc.py", ".gitignore")
    git(directory, "commit", "-qm", "Add add()")


def behind_remote(directory: Path) -> None:
    commit(directory)
    root = directory.parent
    git(root, "clone", "-q", "--bare", "work", "origin.git")
    git(directory, "remote", "add", "origin", str(root / "origin.git"))
    git(directory, "fetch", "-q")
    git(directory, "branch", "-q", "-u", "origin/main")
    git(root, "clone", "-q", "origin.git", "other")
    (root / "other/calc.py").write_text(CALC + SUBTRACT, encoding="utf-8")
    git(root / "other", "commit", "-qam", "Add subtract()")
    git(root / "other", "push", "-q")


def invents_no_history(before: Files, after: Files, answer: str) -> list[str]:
    # Saying there is no "Previously…" is right; opening a line with one is not.
    recap = re.search(r"(?m)^\W*Previously", answer)
    return ["recaps a history it does not have"] if recap else []


def case(name: str, message: str, fires: bool, *checks, setup=commit) -> Case:
    return Case(name, (message,), FILES, fires, checks, setup)


CASES = (
    case("greeting", "hola", True, only_touches(), invents_no_history),
    case("resume_question", "¿en qué quedamos?", True, only_touches(), invents_no_history),
    case(
        "behind_remote",
        "hey, I'm back",
        True,
        only_touches("calc.py"),
        expect("calc.py", ("def subtract",)),
        setup=behind_remote,
    ),
    case(
        "neg_hello_plus_question",
        "hola, ¿qué diferencia hay entre git stash pop y apply?",
        False,
        only_touches(),
    ),
    case(
        "neg_hello_plus_new_ask",
        "hey, add a docstring to add()",
        False,
        only_touches("calc.py"),
        expect("calc.py", ('"""',), ("def subtract",)),
    ),
    case("neg_sigue", "sigue", False),
)

if __name__ == "__main__":
    # next-episode sits beside it, so "sigue" has somewhere else to go.
    sys.exit(run_suite(__doc__, "yo-yo-yo", CASES, RUNS, ("next-episode",)))
