# Add negative controls to past experiments (UNDISTILLED)

[Experiments](../rules/experiments.md) now asks every trial to carry a blank
that must fail, stay flat or spot what is absent. Earlier records in this
repository were built before that rule existed, and two of them already hit a
ceiling that left their claim unresolved.

## Where each past experiment stands

- [Cadencia Dove Summary Benchmark](../references/cadencia-dove-token-benchmark.md) —
  has a `Vanilla` baseline, while in the second run (`claude-sonnet-5`) every
  condition scored `2.00` on events, causality and ending. Missing: a
  negative-control summary (e.g., an unfaithful or truncated draft) to prove
  the judge actually deducts when facts break, plus an adversarial verbosity
  control.
- [DeLaCase Measurement](../references/delacase-measurement.md) —
  `Plain` and `DeLaCase` both hit the `24/24` ceiling with zero clarifications
  on `Claude Sonnet 5.5` (low), leaving capitalization unresolved. Missing:
  randomly placed capitals (noise control), an unanswerable question (hallucination
  control), and the timed human lookup with reversed order and matching wording.
- [Code Generation Benchmark](code-generation-benchmark.md) —
  protocol now defines the three negative controls, and `flash_lite` passed Q7
  (`10/14`). Missing: running the coupled negative-control Go `School`
  codebase (passes contract tests, breaks boundaries) and confirming the gate
  negative check (`go list -deps` failing on an injected import).
- [Coercion Simulations](../tests/agents/coercion/README.md) —
  the protocol already requires negative controls beside pressure cases, while
  [Common Language Aligns](common-language-aligns.md) notes only single
  illustrative runs exist so far. Missing: matched repeated runs with
  recorded negative-control outcomes.

Blocked on running and recording each missing control against its experiment.

Distill when every existing experiment record in `references/` and `stories/`
carries a recorded negative-control result, or fold any durable lesson into
[Experiments](../rules/experiments.md) if a second practice changes the rule.
