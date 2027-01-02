# Branches give cooperation a path

- `main` (or `master`) holds the Canon and the accepted work.
- Work on `main` or `master` when one change can be finished and integrated at a time,
  unless policy requires independent review before integration.
- Give a feature its own branch when it needs isolation or can proceed in parallel.
- Branch from `main` or `master`, and return finished, validated work to it.
- When `dev`-generated code requires third-party review, open a pull request:
  it holds the delta across review rounds, and keeps approval separate from authorship.
- Add `develop` only when concurrent features need a shared integration before `main` or `master`.
- When `develop` earns that role, branch features from it and promote a coherent integration to `main` or `master`.
- A branch or pull request earns its place through the cooperation it coordinates,
  never through ceremony (see [The Harness must Die](the-harness-must-die.md) and
  [OneTwoTree — Distributed Trust](onetwotree-distributed-trust.md)).
