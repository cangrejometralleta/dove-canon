# Cat and Mouse (UNDISTILLED)

A healthy System grows when Entities with conflicting Incentives meet inside a
fair Environment. Knowing how to say No and guide a Model to the right seam
still beats any automated substitute, yet opposing Roles can reproduce part of
that tension when one builds and another tries to break what was built.

## Two opposing Roles

- The Builder (`dev`) aims to ship a working Change that holds together.
- The Challenger (`qa`) aims to Break the system so the System actually works,
  insisting on the small-but-decisive details an author overlooks.
- Every real Defect becomes an explicit Task for the Challenger, whose period
  Incentive is to finish the cycle with every assigned Task closed while also
  running proactive Checks beyond the stated happy path.
- Because the Challenger lacks full Sight of technical cost or impact, that
  Blindness can become an Advantage: their Insistence and Perfectionism outweigh
  a Builder's habit of waving small defects away, and often act as a
  Rubber Duck that forces the Builder to justify hidden assumptions.
- Neither role stays Cat or Mouse for long: a Builder can overwhelm a
  Challenger with plausible Explanations, yet an honest Question from someone
  who genuinely did not understand can topple a neat house of cards — where an
  insider falls into the Straw Man.
- When Requirements arrive ambiguous, the Builder owns the Disambiguation: ask
  whichever Person or Agent holds the context instead of guessing silently.
- When the Challenger asks how a Change works in plain words, that plain
  Explanation forces the Builder to Distill what they built until nothing
  hand-wavy survives.
- Fair Rules hold both Sides honest: the Builder cannot hide failures behind a
  flattering Test, and the Challenger cannot pad counts with invented Noise.
- With an explicit Spec or OpenAPI Contract, test Ownership splits cleanly:
  the Builder writes unit Tests while the Challenger works from the Contract
  to build smoke and integration Tests from the outside (see [Tests](../rules/tests.md)).

This pairs with [Values](../VALUES.md) (*Agreement Teaches nothing*),
[OneTwoTree — Distributed Trust](../patterns/onetwotree-distributed-trust.md),
[The Test is an Entry Point](../patterns/the-test-is-an-entry-point.md), and
[Experiments](../rules/experiments.md): opposing Incentives act as a structural
negative Control against a single Agent validating itself.

Open: which concrete Environment rules prevent gaming on both sides (trivial
defect padding vs. narrow test dodging) across a real build Period?

## Preliminary Trial — School Go Cycles 1–3 (2026-11-29)

Rebuilt all nine `School` routes and fourteen Faults from scratch across three
iterative Cycles in `/tmp/school-cat-and-mouse/` with separate Dev (`unit` tests)
and QA (`smoke` and HTTP integration from `openapi.yaml` and `SPEC.md`) agents:

- Cycle 1 (`/token`, Guard, `Route Unknown`, Startup, `/courses`): Dev passed
  `./build.sh` and every unit test; QA then ran 373 black-box checks against
  `./bin/school` and caught `DEF-1` (4 failures: `GET /courses?page=0;1`,
  `?page=bad;x=1`, `?page=%ZZ`, and `?page=0&size=2;3` returned `200` instead of
  `400` because `r.URL.Query()` silently dropped invalid query pairs). Dev
  replaced `r.URL.Query()` with raw query parsing and added unit coverage; QA
  re-verified 385 of 385 passing checks.
- Cycle 2 (`/students`, `GET /students/{id}`, `campus`): inherited the fixed
  query parser and passed 201 Cycle 2 checks, 385 Cycle 1 regression checks,
  and 6 concurrency/int64 probes (`0` Defects).
- Cycle 3 (`PUT` and `DELETE /students/{id}`): completed all nine routes;
  QA verified 699 of 699 checks (`385 + 201 + 111 + 2` concurrency/isolation
  probes) with zero open Defects (all 13 HTTP-reachable Faults verified over HTTP,
  and `503` verified in Dev unit tests).

Distill when two independent Agent or team Cycles run a `dev`/`qa` opposing
Loop and show defects caught or prevented beyond single-agent checking.
