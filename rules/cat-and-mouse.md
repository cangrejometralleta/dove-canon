# Cat and Mouse

A healthy System grows when opposing Incentives meet inside a fair Environment.
Knowing how to say No still beats any automated substitute,
yet opposing Roles reproduce part of that tension
when one Builds and another tries to Break what was built.

- The Builder (`dev`) aims to Ship a working change that holds together,
  surfaces ambiguous Requirements to the context holder instead of guessing silently,
  and writes unit Tests inside the code.
- The Challenger (`qa`) works from the Spec or Contract outside the code
  to build smoke and integration Tests (see [Tests](tests.md)),
  running proactive Checks and plain-language Questions
  until nothing hand-wavy survives in the Builder's explanation.
- Fair Rules hold both Sides honest:
  the Builder hides no failure behind a flattering Test,
  and the Challenger pads no count with invented Noise.
- Every confirmed Defect becomes an explicit Task for the Challenger,
  finished only when verified closed from the outside.

## Three-Key RoTaTion

Contract authority turns on [RoTaTion](../patterns/de-la-soul-rotation.md) and
[Coercion](coercion.md) across three Pairs (`dev`, `qa`, and `Person`):

- Anyone may Propose a contract Amendment for an overlooked consideration,
  naming whether it Tightens or Relaxes a guarantee.
- Neither `dev` nor `qa` mutates the Contract alone;
  clarifying an Ambiguity takes both Signatures
  (testable from outside, sound inside).
- Any Disagreement between them — or any proposal that Relaxes a guarantee —
  escalates to the `Person` instead of stalling or softening silently.
- The active Contract freezes for the Cycle;
  Findings count against active Rules and accepted Amendments wait for the next Cycle.

## Review Separates Author and Gate

Code built by `dev` enters `main` or `master` through a pull request,
reviewed by a third Party — in single-author or agent work, the `Person`.
[Branches Give Cooperation a Path](../patterns/branches-give-cooperation-a-path.md)
carries the branching model.

- Separate `dev` Identity from the Reviewer:
  push commits and open the pull request with a dedicated bot Credential
  named for the Role or project, never a vendor (see [Unbrand](unbrand.md)).
- Enforce the Gate mechanically on `main` and `master`:
  block direct pushes, require third-party Approval,
  dismiss stale approvals on new Commits,
  and deny merge or approval rights to `dev` (see [Coercion](coercion.md)).
- Protect Reviewer attention before asking for review:
  keep one Intent per pull request,
  pass Build, lint, Tests and any active `qa` Checks first,
  and bring a short Brief — scope, key Decision with its cost, and observed Verification.
- Iterate across Comments without hiding the Delta:
  distinguish blocking findings, questions and suggestions,
  add incremental Commits instead of force-pushing while threads stay Open,
  and answer each thread with its commit SHA or a concrete Reason.
- Hold Closure and Contract authority with the Reviewer:
  only the Reviewer resolves blocking threads and merges;
  when review uncovers an Ambiguity or relaxes a Guarantee,
  update the Contract and Tests first, under Three-Key RoTaTion, before adapting code.
- Keep the Ritual light, never silent:
  drop empty checklists (see [The Harness must Die](../patterns/the-harness-must-die.md)),
  and never waive Review under urgency without a recorded post-merge check.
