# Add Negative Controls to Past Experiments (UNDISTILLED)

[Experiments](../rules/experiments.md) now Asks every trial to carry a Blank
that must fail, stay flat or spot what is absent. Earlier records in this
repository were Built before that rule Existed, and two of them already Hit a
ceiling that left their Claim unresolved.

## Where each past Experiment stands

- [Cadencia Dove Summary Benchmark](../references/cadencia-dove-token-benchmark.md) —
  Has a `Vanilla` baseline, while in the second Run (`claude-sonnet-5`) every
  condition Scored `2.00` on events, causality and ending. Missing: a
  negative-control Summary (e.g., an unfaithful or truncated draft) to prove
  the Judge actually deducts when facts Break, plus an adversarial verbosity
  control.
- [DeLaCase Measurement](../references/delacase-measurement.md) —
  `Plain` and `DeLaCase` both hit the `24/24` ceiling with zero clarifications
  on `Claude Sonnet 5.5` (low), leaving capitalization Unresolved. Missing:
  randomly placed Capitals (noise control), an unanswerable question (hallucination
  control), and the timed human Lookup with reversed order and matching wording.
- [Code Generation Benchmark](code-generation-benchmark.md) —
  Protocol now Defines the three negative Controls, and `flash_lite` passed Q7
  (`10/14`). Missing: running the coupled negative-control Go `School`
  codebase (passes contract tests, breaks boundaries) and confirming the gate
  negative check (`go list -deps` failing on an injected import).
- [Coercion Simulations](../tests/agents/coercion/README.md) —
  The protocol already Requires negative controls beside pressure cases, while
  [Common Language Aligns](common-language-aligns.md) notes only single
  illustrative runs Exist so far. Missing: matched repeated runs with
  recorded negative-control outcomes.

Blocked on running and recording each missing Control against its Experiment.

Distill when every existing Experiment record in `references/` and `stories/`
carries a recorded negative-control Result, or fold any durable lesson into
[Experiments](../rules/experiments.md) if a second practice Changes the rule.
