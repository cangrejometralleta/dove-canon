# The distillation flow

> Draft. Written from one session of practice, not yet weathered.

Chaos fills the passage; what governs drains it.
This is how one story leaves, in the Canon or in a code project.

```mermaid
flowchart TD
    ASK["pending stories or named source?"] --> KIND{"Which project?"}
    KIND -- "the Canon" --> CANONMAP["Values · Rules · Patterns"]
    KIND -- "a code project" --> CODEMAP["docs · code + tests · contract"]
    CANONMAP --> ORIGIN["Read the index or relevant named sources"]
    CODEMAP --> ORIGIN
    ORIGIN --> UNIT{"What is the story boundary?"}
    UNIT -- "one outcome, one intent" --> SINGLE["One story links its source records"]
    UNIT -- "independent outcomes or triggers" --> SPLIT["Separate story docs link to the shared source"]
    UNIT -- "shared context, parts move separately" --> SUB["Parent links substories; each has its own state"]
    SINGLE --> SURVEY["Survey each story and its relevant sources"]
    SPLIT --> SURVEY
    SUB --> SURVEY
    SURVEY --> STATE{"State of each story"}

    STATE -- "trigger met" --> READY["Ready"]
    STATE -- "already said" --> ANSWERED["Answered"]
    STATE -- "same kind as another" --> MERGE["Merge"]
    STATE -- "another repo's work" --> MISPLACED["Misplaced"]
    STATE -- "still in progress" --> MOVING["Moving"]
    STATE -- "a dependency stands" --> BLOCKED["Blocked"]
    STATE -- "trigger not met" --> WAIT["Waiting"]
    STATE -- "a hunch" --> SPEC["Speculative"]

    BLOCKED --> UNBLOCK["Offer the unblocking step"]
    UNBLOCK --> OFFER
    MOVING --> LISTED["Listed, never offered"]
    WAIT --> LISTED
    SPEC --> LISTED

    READY --> OFFER["Table · Count · three options"]
    ANSWERED --> OFFER
    MERGE --> OFFER
    MISPLACED --> OFFER

    OFFER --> PICK{"User picks one"}
    PICK --> READ["Read the story whole"]
    READ --> WHERE{"Where does it govern?"}

    WHERE -- "the project's map" --> LAND["Land it · a rule with its test · a doc in every language"]
    WHERE -- "another repo" --> HANDOFF["Name it · hand it over"]
    WHERE -- "already said" --> NOWHERE["nowhere"]

    LAND --> DRAIN["Delete or Shorten the story"]
    HANDOFF --> DRAIN
    NOWHERE --> DRAIN

    DRAIN --> INDEX["Update STORY.md · the door · Links"]
    INDEX --> STOP["Stop · the commit is its own request"]
```

The project's index counts active story documents, including
substories. Source documents and source links do not count as stories.

## Two maps, one passage

The stages never change. The destinations do.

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

A project names its own map in its `STORY.md` diagram.  
muchi-api was the first: a decision, a rule, a promise.  
Read that diagram before the table above.

- In the Canon a rule is prose an agent runs.  
  In a code project a rule is code, and a test is what makes it executable.
- In the Canon a story is a lesson waiting.  
  In a code project it may be work that has not stopped moving.  
  A moving story never drains early; it leaves when the work does.

## Three questions

Every story answers three, in this order:

1. **Can it move?** Its own `Distill when` line decides.  
   A story names its trigger when it is written;  
   the survey only reads whether it has fired.
2. **Is it already said?** Grep the destinations before you write.  
   A story something already answers is not knowledge; it is a reminder.  
   It leaves without adding a line.
3. **Where does it govern?** The project's map, or not here at all.  
   A to-do list for one project belongs to that project.

## What the first session found

- *Own linter* and *Modular cluster with LiteLLM* were both  
  things to build. Neither was a belief, so neither could reach the Canon.  
  Together they became one roadmap, and a slot opened.
- *What the Muchi refactor left open* held three points.  
  The Canon already answered two; they were muchi-api's work, not ours.  
  One real question remained, waiting for a second adapter.
- A merge lowers the active count. A shortened story still counts.
  Around nine active stories, review the list.

## Open

- Is `stories/roadmap.md` a story, or a stage of its own  
  beside the passage?
- Should this flow reach the README, under "How Context Becomes Canon",  
  once a second session has used it?
