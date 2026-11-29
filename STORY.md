# STORY.md — The Passage between Chaos and Canon

> This file is NOT the project's source of truth.
> Canon lives in Values / Rules / Patterns, which explain themselves;
> README is the door that indexes them.

It is the second of three stages:

```mermaid
flowchart LR
    Chaos["chaos/<br/>raw Life<br/>private"]
    Stories["stories/<br/>Person Removed<br/>review around 9"]
    Values["Values<br/>a Belief"]
    Rules["Rules<br/>a Rule"]
    Patterns["Patterns<br/>a Root"]
    Chaos -->|"Strip the Person"| Stories
    Stories -->|"a Belief"| Values
    Stories -->|"a Rule"| Rules
    Stories -->|"a Root"| Patterns
```

- chaos/ holds the whole experience,
  names and dates still in it,
  never committed to the repository.
- What arrives here is the same piece
  with the person removed:
  what remains is the pattern, never the episode.
- Nothing enters this file without that pruning,
  and that is the whole guarantee
  that a public repo never ends up telling a private life.

From here each piece gets distilled and deleted:
a belief goes to Values,
a rule an agent can execute goes to Rules,
a root goes to Patterns.
The full process is in the README,
under "How Context Becomes Canon".

- Around nine active Stories, review the list and distill what is ready.
  New Stories can still enter while others wait.
- This file shrinks; the canon grows.
- Each entry carries its status:
  UNDISTILLED, SPECULATIVE
  when the connection is still a hunch, not yet a root,
  or BLOCKED when something must be decided or built first.

It isn't called AGENTS.md
because Agents load that name as a project instruction.
This file is not that:
AGENTS.md stays free for the short pointer to canon.

## Undistilled Context

9 active Stories.

- [Roadmap](stories/roadmap.md) — own linter and modular cluster with LiteLLM
- [Another three showing up on its own](stories/another-three-showing-up.md) (SPECULATIVE)
- [The Distance the User Opens](stories/the-distance-the-user-opens.md) (SPECULATIVE)
- [A Memory at the Root](stories/memory-index.md)
- [A Channel for Design](stories/a-channel-for-design.md) (BLOCKED: second working Kind) — the Value landed and the Catalog in `like-to-move-it` has its API entry
- [Common Language Aligns](stories/common-language-aligns.md) — psychology and common language as small, calibrated contributions to alignment
- [Code Generation Needs an Understandability and Change-Cost Trial](stories/code-generation-benchmark.md) (MOVING: Luna High G-L Dove failed the adapter contract; Sonnet High G-L Dove and Caveman passed it; vanilla on Sonnet, understandability/change-cost metrics, smaller cases and replications remain) — compare vanilla, Caveman and Dove against School on correctness, boundaries, understandability and change cost
- [Add Negative Controls to Past Experiments](stories/negative-controls-for-experiments.md) (BLOCKED: missing control runs) — add recorded negative controls to past summary, DeLaCase, code-generation and coercion experiments
- [Cat and Mouse](stories/cat-and-mouse.md) — opposing `dev` and `qa` incentives in a fair environment: break the system so it works

## Provenance Map

- [Provenance Map](stories/provenance-map.md) — which conversation each thing came from.
