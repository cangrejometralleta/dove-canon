# Roadmap

Things the project means to build. Not belief, and not canon
until each one exists.

## Own linter

The rules are already almost all mechanical — count
beats, count the words in a name, measure nesting. A Go binary that
reads rules as its own config would close the loop: the markdown
is already a three-layer AST, and the project would validate itself
against its own document. It's roadmap, not belief. It doesn't go up
to canon until it exists.

## Modular cluster with LiteLLM

Long-term technical goal. Natural
continuation of `The Guest you can Evict`. Wait until it exists.

## Test what the harness claims

We question whether our own harness is useful, and only a test answers that.
Each skill gets cases with a blank arm and negative controls, as
[next-episode](../tests/agents/next_episode/run.py) has.
What cannot show its gain is a candidate to leave,
as [DeLaCase](../references/delacase-history.md) did.
