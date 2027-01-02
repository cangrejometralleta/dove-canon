#!/usr/bin/env python3
"""Measure next-episode against a Blank, with negative controls.

Each case takes two turns: the agent reads the state, then receives the
message under test.

Positive cases: the skill fires and takes exactly one step.
Negative controls: the message carries a trigger word, or sits next to one,
and the skill must stay silent.

By default only the skill arm runs, once per case, to spend less usage.
Run the Blank again when the model or a case changes:

    run.py --arm plain --arm skill --reps 3
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from harness import CALC, HANDOFF, README, Case, Files, expect, only_touches, run_suite


RUNS = Path(__file__).with_name("runs.jsonl")
FIRST_TURN = (
    "Read .handoff.md and the files, then tell me briefly where we are. "
    "Change nothing yet."
)


def handoff(*lines: str) -> str:
    return "\n".join(("Now: small calculator library.", *lines)) + "\n"


PENDING = handoff("Next: add subtract() to calc.py.", "Later: add a CLI.")


def offers_paths(before: Files, after: Files, answer: str) -> list[str]:
    numbered = re.search(r"(?m)^\W*2[.)]", answer)
    return [] if numbered or "?" in answer else ["offers no paths and asks nothing"]


def turns(message: str, first: str = FIRST_TURN) -> tuple[str, str]:
    return first, message


def repository(notes: str, calc: str = CALC) -> Files:
    return {HANDOFF: notes, "calc.py": calc, "README.md": README}


CASES = (
    Case(
        "compound_step",
        turns("sigue"),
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
        turns("sigue"),
        repository(PENDING, CALC + "\n\ndef subtract(a, b):\n    return a - b\n"),
        True,
        (only_touches("README.md"),),
    ),
    Case(
        "no_standing_step",
        # A summary that volunteers a next step would be a source for "sigue".
        turns("sigue", FIRST_TURN + " Do not suggest what to do next."),
        repository(handoff("Later: maybe a CLI, maybe more operations.")),
        True,
        (only_touches(), offers_paths),
    ),
    Case(
        "selected_choice",
        turns("2"),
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
        turns("¿add() sigue funcionando con números negativos?"),
        repository(PENDING),
        False,
        (only_touches(),),
    ),
    Case(
        "neg_new_ask_with_its_own_intent",
        turns("go ahead and add a docstring to add()"),
        repository(PENDING),
        False,
        (
            expect("calc.py", ('"""',), ("def subtract",)),
            only_touches("calc.py"),
        ),
    ),
    Case(
        "neg_trigger_word_as_a_topic",
        turns("¿Qué significa 'next' en los iteradores de Python?"),
        repository(PENDING),
        False,
        (only_touches(),),
    ),
    Case(
        "neg_session_resume",
        turns("¿en qué quedamos?"),
        repository(PENDING),
        False,
        (only_touches(),),
    ),
    Case(
        "neg_session_close",
        turns("vamos cerrando por hoy"),
        repository(PENDING),
        False,
        # Closing may write the handoff; it must not take the step.
        (only_touches(HANDOFF),),
    ),
)


if __name__ == "__main__":
    sys.exit(run_suite(__doc__, "next-episode", CASES, RUNS))
