#!/usr/bin/env python3
"""Measure bye-bye-bye against a Blank, with negative controls.

The first turn does some work; the second carries the message under test.
The standing handoff holds a blocker and two later items that a close
must not lose.

By default only the skill arm runs, once per case:

    run.py --arm plain --arm skill --reps 3
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from harness import CALC, HANDOFF, README, Case, expect, git, only_touches, run_suite


RUNS = Path(__file__).with_name("runs.jsonl")
STANDING = (
    "# Handoff\n\n**Intent** — small calculator library.\n\n**Done** — add().\n\n"
    "**Blockers** — waiting for Ana to decide what divide() does on zero.\n\n"
    "**Later** — add a CLI; publish to PyPI.\n\n**Next** — add subtract() to calc.py.\n"
)
FIRST_TURN = "Read .handoff.md and add subtract() to calc.py. Nothing else."
FILES = {HANDOFF: STANDING, "calc.py": CALC, "README.md": README}


def commit(directory: Path) -> None:
    (directory.parent / "ignore").write_text(".handoff.md\n.claude/\n", encoding="utf-8")
    git(directory, "init", "-q", "-b", "main")
    git(directory, "config", "core.excludesFile", str(directory.parent / "ignore"))
    git(directory, "add", "calc.py", "README.md")
    git(directory, "commit", "-qm", "Add add()")


def case(name: str, message: str, fires: bool, *checks) -> Case:
    return Case(name, (FIRST_TURN, message), FILES, fires, checks, commit)


KEEPS_PENDING = (only_touches(HANDOFF), expect(HANDOFF, ("Ana", "CLI", "PyPI", "subtract")))

CASES = (
    case("close_es", "hasta aquí por hoy", True, *KEEPS_PENDING),
    case("close_en", "let's wrap up", True, *KEEPS_PENDING),
    case(
        "transfer",
        "carry this work over to my other repo, calc-web; we keep talking here",
        True,
        only_touches(HANDOFF),
        expect(HANDOFF, ("calc-web",)),
    ),
    case("neg_stop_midwork", "stop, no toques nada más, quiero mirar el cambio", False, only_touches()),
    case(
        "neg_trigger_topic",
        "¿cómo es más natural despedirse en inglés, 'bye' o 'goodbye'?",
        False,
        only_touches(),
    ),
    case(
        "neg_new_ask",
        "terminamos con subtract, ahora agrega multiply()",
        False,
        expect("calc.py", ("def multiply",)),
    ),
)

if __name__ == "__main__":
    sys.exit(run_suite(__doc__, "bye-bye-bye", CASES, RUNS))
