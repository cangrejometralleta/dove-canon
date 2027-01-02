---
name: next-episode
description: "Take exactly one already-recommended next step. Use when the user affirmatively says ‘next’, ‘go’, ‘vamos’, ‘sigues’, ‘let’s go’, ‘come on’, ‘sigue’, ‘continue’, ‘go on’, ‘go ahead’, ‘carry on’, ‘proceed’, ‘do the next step’, ‘do it’, ‘keep going’, ‘ship it’, ‘dale’, ‘continúa’, ‘siguiente’, ‘adelante’, ‘hazlo’, ‘hagámoslo’, ‘procede’, ‘va’ or ‘de una’, selects a numbered option, or asks to take the named next step; confirm it still holds and name the following step."
---

# NextEpisode

The Name Recalls *The Next Episode* by Dr. Dre featuring Snoop Dogg.
The next episode makes the Continuation easier to remember.

A Continuation, not a Plan and not a session Opening.
It Takes the Step that was already named,
does it once,
and names the one that follows.

The next Turn Lives in [ByeByeBye](../bye-bye-bye/SKILL.md).
The Canon Lives in [Change Growth](../../../rules/change-growth.md).
The Shape Lives in [The Lever and the Tape](../../../patterns/the-lever-and-the-tape.md).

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

Before taking a Step, compare it with the Steps named in the latest three
consecutive NextEpisode invocations available in this Thread. Compare the
outcome, not the wording. On the third consecutive invocation that names the
same Step, defer to [SayNoGo](../say-no-go/SKILL.md) before taking it again.
SayNoGo checks whether the repeated attempts produced new Evidence or whether
a different observation is needed.

Do not invoke to open a Session; YoYoYo reconstructs state.
Do not invoke to close one; ByeByeBye writes the Handoff.
Do not invoke for a new Ask that carries its own intent.

## Find the Recommendation

Read the smallest Source that already names a next step:

1. **Selected Choice** — the user's latest number,
   resolved against the numbered choices immediately before it.
2. **This Thread** — the last explicit `Next` line Stated here.
3. **Handoff** — the explicit `Next` in `.handoff.md`, when present.
   Respect its `Blockers` and the state of any named related repository.
   A `Logs` reference is evidence to consult, not a Step to execute.
4. **Plan** — the next unchecked Step in an approved Plan.

The selected Choice Wins over a standing `Next`.
The Thread Wins over the Handoff when both speak.
`Now` names the current Scope. `Later` preserves context.
Neither is a Recommendation.
When no source names a step, do not Invent one.
Defer to [GimmeGimmeGimme](../gimme-gimme-gimme/SKILL.md) to frame grounded
ways forward from the current intent and evidence, then wait for the user's
choice. If the current position is unclear, Gimme asks one focused question.
Do not send the user back to YoYoYo just because no next step was named.

## Confirm it Holds

A named Step can Expire before it runs.
Check three Things:

1. Does this repository, and any related repository named in the Thread,
   still Look the way the step assumed? Do not scan other repositories.
2. Did the user Change the intent since the step was named?
3. Was the Step already done by a later turn or another session?

When it holds, Take it.
When it does not, name what Changed in one line,
restate one Step, and take that one.
Never take a Step the evidence already contradicts.

## Take one Step

One Step is one Outcome that can be verified alone.
When the Recommendation Carries more than one Outcome,
take the first independently verifiable Part
and leave the rest as `Later`.

The Step includes the documentation its own Change leaves stale:
a new function Carries its line in the list that names the functions.
Update only what this Change made false or incomplete.
The other Parts Stay `Later`, and so does their documentation.
`.handoff.md` is not part of it.

An explicit request or affirmative selection authorizes the named Boundary.
If that selected Step is a push, use the requested destination or the current
branch's configured upstream when it is clear. Do not ask for the same
permission again: attempt the push and report its result. Ask only when the
destination is missing or ambiguous; stop if Git rejects it. Never create an
upstream or bypass branch protection.

Do the Work. Do not narrate the options.
Do not start a second Part because the first was small.
When a Boundary has not been authorized —
a push, a deletion, an outward send — stop before it and Ask.
An explicit request or affirmative selection already authorizes that named
Boundary; do not ask for the same permission twice.

## Verify

Verify what the step Claims, and nothing wider:

- a file Change, by reading the result or running its check;
- a Command, by its exit and its output;
- a rule Edit, by the link and the frontmatter it names.

When Verification Fails, report the Failure and stop.
A failed step is the next Step.

## What it Returns

For a routine step, report `Done`, `Verified` and `Next`; include `Later`
only when useful context was deferred. Report `Blockers` when something
prevents progress. Include related-repository state and `Logs` only when
they affect the Step. These conditional details keep a step report concise;
the checkpoint and closing handoff retain the full state.

```text
✅ **Done** — Linked the reading Rotation into the rules index.

**Verified** — the path Resolves; the frontmatter parses.
**Next** — Reload the skills in the local client.
**Later** *(context only)* — Translate the rotation labels.
```

When nothing Holds:

```text
⚠️ No standing Recommendation found.
Defer to GimmeGimmeGimme to frame grounded options and wait for the user's choice.
```

## Bounds

- Never take a Step no source named.
- Never execute `Now` or `Later` as the standing Recommendation.
- Never infer a numbered choice from anything but the user's reply.
- Never take two Steps in one invocation.
- Never replace a session Opening or a session closing.
- Never Write, rewrite or delete `.handoff.md` here.
- Never Push, delete or send without explicit authority.
- Never report a Step done that verification did not confirm.
- Never silently redefine the Step the user was waiting on.
