---
name: next-episode
description: "Take exactly one already-recommended next step. Use when the user affirmatively says ‘next’, ‘go’, ‘vamos’, ‘sigues’, ‘let’s go’, ‘come on’, ‘sigue’, ‘continue’, ‘go on’, ‘go ahead’, ‘carry on’, ‘proceed’, ‘do the next step’, ‘do it’, ‘keep going’, ‘ship it’, ‘dale’, ‘continúa’, ‘siguiente’, ‘adelante’, ‘hazlo’, ‘hagámoslo’, ‘procede’, ‘va’ or ‘de una’, selects a numbered option, or asks to take the named next step; confirm it still holds and name the following step."
---

# NextEpisode

The name recalls *The Next Episode* by Dr. Dre featuring Snoop Dogg.
The next episode makes the continuation easier to remember.

A continuation, not a plan and not a session opening.
It takes the step that was already named,
does it once,
and names the one that follows.

The next turn lives in [ByeByeBye](../bye-bye-bye/SKILL.md).
The Canon lives in [Change Growth](../../../rules/change-growth.md).
The shape lives in [The Lever and the Tape](../../../patterns/the-lever-and-the-tape.md).

```mermaid
flowchart TD
    START["next · go · vamos · sigues · let's go · come on<br/>sigue · continue · go on · 1/2/3"] --> FIND{"Recommendation Found?"}
    FIND -- No --> OPTIONS["Defer to GimmeGimmeGimme · Frame grounded paths · Wait"]
    FIND -- Yes --> HOLDS{"Still Holds?"}
    HOLDS -- No --> RENAME["Name what Changed · Restate one Step"]
    HOLDS -- Yes --> REPEAT{"Same outcome-level Step<br/>in 3 consecutive invocations?"}
    REPEAT -- Yes --> SAYNOGO["Defer to SayNoGo · Stop"]
    REPEAT -- No --> SIZE{"One Step?"}
    RENAME --> REPEAT
    SIZE -- No --> SPLIT["Take the first independent Part"]
    SIZE -- Yes --> DO["Take the Step"]
    SPLIT --> DO
    DO --> VERIFY["Verify what the Step Claims"]
    VERIFY --> REPORT["Report Done · Name the next Step"]
```

## When it Runs

Invoke when the user uses `next`, `go`, `vamos`, `sigues`, `let's go`
or `come on` as an affirmative continuation prompt. Also accept `sigue`,
`continue`, `go on`, `do it`, `keep going`, `siguiente`, `adelante`, `hazlo`
and `dale`, a reply with the number of a presented choice,
or a request to proceed and do the next step.

These phrases select the standing recommendation; they do not create one.

Before taking a step, compare it with the steps named in the latest three
consecutive NextEpisode invocations available in this thread. Compare the
outcome, not the wording. On the third consecutive invocation that names the
same step, defer to [SayNoGo](../say-no-go/SKILL.md) before taking it again.
SayNoGo checks whether the repeated attempts produced new evidence or whether
a different observation is needed.

Do not invoke to open a session; YoYoYo reconstructs state.
Do not invoke to close one; ByeByeBye writes the handoff.
Do not invoke for a new ask that carries its own intent.

## Find the Recommendation

Read the smallest source that already names a next step:

1. **Selected choice** — the user's latest number,
   resolved against the numbered choices immediately before it.
2. **This thread** — the last explicit `Next` line stated here.
3. **Handoff** — the explicit `Next` in `.handoff.md`, when present.
   Respect its `Blockers` and the state of any named related repository.
   A `Logs` reference is evidence to consult, not a step to execute.
4. **Plan** — the next unchecked step in an approved plan.

The selected choice wins over a standing `Next`.
The thread wins over the handoff when both speak.
`Now` names the current scope. `Later` preserves context.
Neither is a recommendation.
When no source names a step, do not invent one.
Defer to [GimmeGimmeGimme](../gimme-gimme-gimme/SKILL.md) to frame grounded
ways forward from the current intent and evidence, then wait for the user's
choice. If the current position is unclear, gimme asks one focused question.
Do not send the user back to YoYoYo just because no next step was named.

## Confirm it Holds

A named step can expire before it runs.
Check three things:

1. Does this repository, and any related repository named in the thread,
   still look the way the step assumed? Do not scan other repositories.
2. Did the user change the intent since the step was named?
3. Was the step already done by a later turn or another session?

When it holds, take it.
When it does not, name what changed in one line,
restate one step, and take that one.
Never take a step the evidence already contradicts.

## Take one Step

One step is one outcome that can be verified alone.
When the recommendation carries more than one outcome,
take the first independently verifiable part
and leave the rest as `Later`.

The step includes the documentation its own change leaves stale:
a new function carries its line in the list that names the functions.
Update only what this change made false or incomplete.
The other parts stay `Later`, and so does their documentation.
`.handoff.md` is not part of it.

An explicit request or affirmative selection authorizes the named boundary.
If that selected step is a push, use the requested destination or the current
branch's configured upstream when it is clear. Do not ask for the same
permission again: attempt the push and report its result. Ask only when the
destination is missing or ambiguous; stop if Git rejects it. Never create an
upstream or bypass branch protection.

Do the work. Do not narrate the options.
Do not start a second part because the first was small.
When a boundary has not been authorized —
a push, a deletion, an outward send — stop before it and ask.
An explicit request or affirmative selection already authorizes that named
boundary; do not ask for the same permission twice.

## Verify

Verify what the step claims, and nothing wider:

- a file change, by reading the result or running its check;
- a command, by its exit and its output;
- a rule edit, by the link and the frontmatter it names.

When verification fails, report the failure and stop.
A failed step is the next step.

## What it Returns

For a routine step, report `Done`, `Verified` and `Next`; include `Later`
only when useful context was deferred. Report `Blockers` when something
prevents progress. Include related-repository state and `Logs` only when
they affect the step. These conditional details keep a step report concise;
the checkpoint and closing handoff retain the full state.

```text
✅ **Done** — Linked the reading Rotation into the rules index.

**Verified** — the path Resolves; the frontmatter parses.
**Next** — Reload the skills in the local client.
**Later** *(context only)* — Translate the rotation labels.
```

When nothing holds:

```text
⚠️ No standing Recommendation found.
Defer to GimmeGimmeGimme to frame grounded options and wait for the user's choice.
```

## Bounds

- Never take a step no source named.
- Never execute `Now` or `Later` as the standing recommendation.
- Never infer a numbered choice from anything but the user's reply.
- Never take two steps in one invocation.
- Never replace a session opening or a session closing.
- Never write, rewrite or delete `.handoff.md` here.
- Never push, delete or send without explicit authority.
- Never report a step done that verification did not confirm.
- Never silently redefine the step the user was waiting on.
