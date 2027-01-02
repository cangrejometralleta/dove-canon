---
name: yo-yo-yo
description: "Resume a project at the start of a returning session: recover where work stopped, what is done, what remains, and the next step. Use for greetings like ‘hey’, ‘yo’, ‘hi’, ‘hello’, ‘hola’, ‘buenas’, ‘morning’, ‘sup’ or ‘I’m back’, or requests like ‘where did we leave off?’, ‘catch me up’, ‘what remains?’, ‘what’s left?’, ‘where were we?’, ‘pick up where we left off’, ‘retomemos’, ‘¿por dónde íbamos?’, ‘¿en qué quedamos?’, ‘¿en qué estábamos?’, ‘¿qué falta?’, ‘sigamos donde lo dejamos’ or ‘ponme al día’; also check whether recent work split into multiple intents."
---

# YoYoYo

A session opening, not a standup and not a code review.
It reconstructs where the work stopped,
checks whether the change stayed one change,
and leaves one part ready to continue.

Open with a brief three-act recap of the previous session, beginning
"Previously…": what brought the work there, what changed or became clear,
and where it stopped. Use the session history, bounded by the latest `til`
or `yo-yo-yo` recap when one exists. Then give the current handoff below;
the recap supplies continuity and does not replace the present-state check.

Without session history there is no recap: no "Previously…".
Say so in one line and go straight to the handoff.
A recap rebuilt from the handoff and git would only repeat it.

The next turn lives in [NextEpisode](../next-episode/SKILL.md).
The Canon lives in [Change Growth](../../../rules/change-growth.md).
The shape lives in [The Lever and the Tape](../../../patterns/the-lever-and-the-tape.md).

```mermaid
flowchart TD
    START["hey · yo · hi · hola · sup dove"] --> UPSTREAM{"Upstream Exists?"}
    UPSTREAM -- Yes --> PULL["Attempt Pull · Rebase · Autostash"]
    UPSTREAM -- No --> LOCAL["Continue from local State"]
    PULL --> SYNC{"Synchronization Succeeded?"}
    SYNC -- No --> SAFE{"Git State Safe to Read?"}
    SAFE -- Yes --> LOCAL
    SAFE -- No --> STOP["Report unresolved Git State · Stop"]
    SYNC -- Yes --> EVIDENCE["Read Handoff · History · Changes · Canon"]
    LOCAL --> EVIDENCE
    EVIDENCE --> RECONSTRUCT["Reconstruct Intent · Done · Open · State"]
    RECONSTRUCT --> GROWTH{"Growth"}
    GROWTH -- Together --> NEXT["Name one Next Step"]
    GROWTH -- Split --> NOW["Name current Scope · Preserve deferred Context"]
    GROWTH -- Unclear --> CHECK["Name one focused Check"]
```

## When it Runs

Use at the beginning of a new session when recent work may matter.
Also use when the user asks where they were, what remains,
or whether the work has become too large.

Do not invoke for a clean, self-contained ask
that does not depend on earlier work.

## Synchronize

Before reading the handoff or reconstructing state,
identify the current branch and its configured upstream.
When an upstream exists, attempt within available permissions:

```
git pull --rebase --autostash
```

This pulls remote commits, rebases local commits when needed,
and preserves staged and unstaged changes across the rebase.
Then read git state again; the reconstructed session starts there.
Synchronization is best effort, not a prerequisite for opening a session.

When no upstream exists, name the branch and continue without pulling.
Never create an upstream during session opening.
If synchronization is unavailable, denied or fails without leaving
an unresolved operation or conflict, report the limitation and continue
from local evidence. Do not request additional permission solely
to synchronize during session opening.
Do not claim the local state reflects the latest remote state.
If a rebase or merge remains in progress, or conflicts remain
after autostash restoration, stop and report the exact Git state.

## Evidence

Read the smallest recent window that explains the current state:

1. **Continuity** — `.handoff.md` at the repository root, when present.
   It may hold a compact working checkpoint or a full closing handoff.
   Treat either as the previous session's explicit state,
   then confirm its claims against current repository state.
   If `Transfer` says `To`, read only that named receiver handoff and resume
   from its `Next`; if it says `From`, this repository owns the active `Next`.
   A copied handoff is sufficient to resume; verify source state only when that
   repository is already identified and accessible. Do not scan siblings.
2. **History** — recent sessions for this repository,
   newest first. Read summaries, user intent, decisions,
   touched files and the last unresolved step.
3. **Changes** — current branch, staged, unstaged and untracked paths,
   plus a focused diff summary and recent commits when needed.
4. **Canon** — the rule or nearby plan named by that work,
   only when it changes what should continue.

The handoff names the continuation. History explains it.
Git confirms the durable state.
No one source overrides a present disagreement.

Prefer the local session store for history.
Scope it to the current repository or working directory
and start with the most recent seven days.
If the store is unavailable or empty, say so and continue from git.
Never invent missing intent from a diff.

If `.handoff.md` is absent, continue from history and git.
Do not create, rewrite or delete the handoff during session opening.

Do not read every turn, every diff or the whole repository.
Expand one nearby session or one changed path only when the summary
cannot distinguish the active intent from a completed one.

## Reconstruct the Handoff

Name five things:

1. **Intent** — what the latest coherent work was trying to achieve.
2. **Done** — what history and changes agree is already complete.
3. **Open** — the concrete unresolved decision, edit or validation.
4. **State** — changed paths, branch and relevant recent commit.
5. **Transfer** — the paired repository and handoff that owns `Next`, or `None`.

Mark uncertain claims as `Inferred`.
If history and git disagree, name the disagreement
and trust neither until one focused check resolves it.

## Check the Growth

Group recent work by intent, not by file count alone.
Ask:

1. Does one intent explain every relevant change?
2. Did a second responsibility, deliverable or boundary appear?
3. Can the next step be named with one action?

Return one state:

- `Together` — one intent still holds the work.
- `Split` — two or more intents now compete.
- `Unclear` — the available evidence cannot separate them.

Three changed files are a prompt to check, not proof of excess.
Several intents in one file still mean `Split`.
Do not review quality, find bugs or rank severity.

## Go by Parts

When the state is `Split`, divide by independent intent.
For each part, name its outcome and owned paths.
Order parts by dependency:

1. the part that unblocks the others;
2. the smallest independently verifiable part;
3. the remaining parts, each for a later thread.

Select exactly one `Now` part as the current scope.
Everything else becomes `Later` context.
Neither label is an executable recommendation.
Name exactly one `Next` step inside the current scope.
Do not edit, stage, commit or start a second part during this opening.

When the state is `Together`, name one next step.
When it is `Unclear`, name one focused check that can decide.

When the user must choose, invoke
[GimmeGimmeGimme](../gimme-gimme-gimme/SKILL.md) to present up to three numbered
options. Do not name a `Next` until the user answers.
The chosen number becomes the selected step for
[NextEpisode](../next-episode/SKILL.md).

## What it Returns

Keep the three-act "Previously…" recap concise, then keep the opening short.
Ground every claim in a session, a path, a commit or an explicit user message.
If the session history is unavailable, say that in one line
and continue from the handoff and Git evidence.

```text
**Where we were** — Add session continuity to project Skills.

**Done** — the growth rules already Define Together, Split and Unclear.
**Open** — Connect recent session intent with the current git state.
**State** — 2 modified Paths on main; no relevant commit yet.

⚠️ **Growth: Split**

**Now** *(current scope)* — Build the session-opening Skill.
**Later** *(context only)* — Wire client discovery and reload it.

**Next** — Validate the Skill frontmatter and links.
```

If there is no relevant unfinished work, say:

```text
✅ No unfinished Thread found.
The new ask can Begin from a clean intent.
```

## Bounds

- Never present inference as recorded history.
- Never force pull, force push or discard local changes.
- Never continue past an unresolved rebase or autostash conflict.
- Never absorb unrelated dirty paths into the active work.
- Never call growth a code review.
- Never continue two parts in one thread.
- Never present `Now` or `Later` as executable recommendations.
- Never mix a standing `Next` with numbered options.
- Never require session history when git can still state the known facts.
- Never claim the session store is current after an unavailable or failed query.
