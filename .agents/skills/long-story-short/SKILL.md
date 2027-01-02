---
name: long-story-short
description: "List pending Stories from the project's index or user-named sources, sort each by what it waits on, and distill the one the user picks to where it governs. Use when the user asks for pending Stories or what can be distilled, wants to pick one or split a shared source into Stories or substories, or the Story list needs review. It lands one Story per turn and never commits."
---

# LongStoryShort

The name recalls *long story short* by Taylor Swift.

A drain and splitter, not a general writer.
It finds story units in the index or user-named sources,
shows what waits in the passage,
and moves one piece to where it governs.

The passage lives in [STORY.md](../../../STORY.md)
and in the README, under "How Context Becomes Canon".
The flow lives in [the Distillation Flow](distillation-flow.md).

## Two Kinds of Project

The passage is the same everywhere: chaos, stories, then what governs.
Only the destinations change. Read the project's own `STORY.md` first;
its diagram names them. Without one, use the nearer map below.

## Origins and Story Boundaries

A story may come from any source the user names or the project makes available:
a Jira ticket, another tracker, a document, a pull request, a conversation,
or several records together. The source is provenance; it does not decide
how many stories there are.

- Read only the relevant source material that is available. Keep its URL,
  ticket ID or repository path linked from the story; never claim to have
  read inaccessible material.
- Group source records by the intent and outcome they serve, not by document
  or ticket count. Several tickets can support one story, and one document
  can contain several stories.
- Use separate story documents when outcomes or triggers can move separately.
  Link each one to the shared source and to related stories instead of copying
  the source text.
- Use a parent and linked substories when parts share an intent or context
  but need their own triggers, states or dependencies. A child can move on its
  own; keep only shared context or an independent open outcome in the parent.
- List every active story and substory in the project's index. The active count includes
  those story units; source documents and links do not count as stories.
- If no story index exists, use the project's existing index or document
  pattern and keep source links explicit; do not invent a new structure.

In the Canon, private raw life still needs its person's removal before it can
enter `STORY.md`. For other projects, a user-named ticket or document can be
worked as a source directly, subject to the project's own privacy boundaries.

| Piece | The Canon | A code project |
| --- | --- | --- |
| raw life | `chaos/`, never committed | `chaos/` — logs, emails, transcripts |
| the door | `README.md` | a root `MEMORY.md` indexing `docs/` |
| a belief | `values/` | — |
| a decision | — | `docs/`, in every language the project keeps |
| a rule | `rules/` | code, held by a test |
| a root | `patterns/` | — |
| a promise | — | the API contract, such as `openapi.yaml` |
| to build | `stories/roadmap.md` | wherever the project tracks work |

A code project's story may be work that has not stopped moving.
That is its own state, and it never drains early.

## Blocked is not Waiting

`Waiting` needs the world to repeat something; nobody can hurry it.
`Blocked` needs someone to do something: decide, build, or land another story.

- Mark it in the index: `(BLOCKED: what)`, beside `(SPECULATIVE)`.
- Inside the story, a `Blocked on` line sits beside `Distill when`.  
  The first names the dependency; the second, the moment it can move.
- A story with parts blocks only the part that waits.  
  The free part is named apart, so it can move alone.

## When it Runs

- The user asks for pending, undistilled or open stories.
- The user asks to assess stories from named source records or split a shared
  source into separate stories or linked substories.
- The user wants to pick a story, or asks which one can move.
- The story list needs review, for example when it reaches nine active stories.

Do not invoke merely to capture raw chaos. In the Canon, stripping the person
is still a human step.

## Survey

Read the project's story index if one exists, then each story it lists. For a
named-source request, start from those source records and follow relevant links
only as needed to establish intent, state or provenance. If there is no index,
use the project's existing document pattern. The provenance map is not a story;
leave it out of the count.

For each story, name its **state**:

| State | Means | Signal |
| --- | --- | --- |
| `Ready` | Its own trigger has been met | the `Distill when` line is true now |
| `Answered` | A destination already decides it | a rule, a doc or a test says it |
| `Merge` | It is the same kind as another story | two roadmap items, two sightings |
| `Misplaced` | It belongs to another repository | a to-do list for one project |
| `Moving` | Work still in progress | a half-built feature, gaps named |
| `Blocked` | A named dependency stands in front | a decision, a tool or another story |
| `Waiting` | Its trigger is not met | one lived instance, no second |
| `Speculative` | Marked a hunch by its author | `(SPECULATIVE)` in the index |

Check `Answered` with a grep over the destinations,
never from memory: `rules/`, `values/` and `patterns/` in the Canon;
`docs/`, the code, its tests and the contract in a code project.
Quote the line that answers it.

## Present

One table: number, story, state, one line of why.
Then the active count. Around nine, suggest a review.

Then up to three numbered options, only among `Ready`,
`Answered`, `Merge` and `Misplaced`. Recommend one, and say why.
`Moving`, `Waiting` and `Speculative` are listed, never offered.
A `Blocked` story is never offered either; its unblocking step is,
when that step can be taken now.
If nothing can move, say so and stop.

The user picks by number. A number from the table
that is not an option: read that story, name what it waits on,
and offer the nearest move it allows, if any.

## Land

One story per turn. Read it whole before moving it.

Use the destinations from the project's map, plus two that hold anywhere:

| Destination | When |
| --- | --- |
| another repository | work that belongs there; name it, do not do it |
| nowhere | the destination already says it |

1. Land the piece where it governs.
   Keep the author's wording and rhythm; move it, do not rewrite it.
   A new line in the Canon follows [Paragraph](../../../rules/paragraph.md).
   A rule landing in code lands with the test that holds it.
   A decision landing in `docs/` lands in every language,
   per [Translations](../../../rules/translations.md).
2. Delete the story, or shorten it to what still waits.
3. Update the index and the count in `STORY.md`,
   and the door when a new doc appeared: `MEMORY.md` in a code project.
4. Grep for links to the old path, and repair every one.

A story that only shrinks keeps its slot.
Say so; the count does not move.

## What it Returns

```text
✅ Merged Own linter and LiteLLM into stories/roadmap.md
STORY.md has 8 active Stories.

Next — commit the merge.
```

## Bounds

- Never promote unprocessed private chaos into a story. In the Canon, the user
  removes the person first; elsewhere follow the project's privacy boundaries.
- Never assume one source record equals one story, or one document contains
  only one story.
- Never distill a `Moving`, `Blocked`, `Speculative` or `Waiting` story unless the user insists,
  and then name what the project loses by taking it early.
- Never land two stories in one turn.
- Never rewrite a human's rhythm to make it fit.
- Never commit; [PushItToTheLimit](../push-it-to-the-limit/SKILL.md) does that.
- Never do another repository's work from here; name it and hand it over.
