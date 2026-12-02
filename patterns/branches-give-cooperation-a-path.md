# Branches Give Cooperation a Path

- `main` (or `master`) Holds the Canon and the accepted Work.
- Work on `main` or `master` when one Change can be finished and integrated at a time,
  unless policy Requires independent Review before integration.
- Give a Feature its own branch when it needs isolation or can proceed in parallel.
- Branch from `main` or `master`, and return finished, validated work to it.
- When `dev`-generated code requires third-party Review, open a pull request:
  it Holds the Delta across review rounds, and keeps Approval separate from Authorship.
- Add `develop` only when concurrent Features need a shared Integration before `main` or `master`.
- When `develop` earns that role, branch Features from it and promote a coherent Integration to `main` or `master`.
- A Branch or pull request earns its place through the Cooperation it coordinates,
  never through ceremony (see [The Harness must Die](the-harness-must-die.md) and
  [OneTwoTree — Distributed Trust](onetwotree-distributed-trust.md)).
