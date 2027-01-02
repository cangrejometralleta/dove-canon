---
name: bye-bye-bye
description: "Close a work session with a concise repository handoff. Use when the user says ‘bye dove’, ‘chao dove’, ‘I’m done for now’, ‘let’s wrap up’, ‘let’s stop here’, ‘that’s it for today’, ‘call it a day’, ‘signing off’, ‘hasta aquí por hoy’, ‘lo dejamos aquí’, ‘cerremos’, ‘terminamos por hoy’ or ‘deja un handoff’, asks to leave a handoff, or wants the next session to resume safely. Also prepares a copy-ready handoff to move a thread to another repository: ‘move this thread to another repo’, ‘carry this work over’, ‘transfer this work’."
---

# ByeByeBye

The name recalls *Bye Bye Bye* by NSYNC; the farewell makes it easier to remember.

A session closing, not a summary for display.
It leaves the next session one durable thread to pick up.

The next turn lives in [YoYoYo](../yo-yo-yo/SKILL.md).
The Canon lives in [Change Growth](../../../rules/change-growth.md).
The working snapshot lives in [RememberTheDay](../remember-the-day/SKILL.md).
The closing recap lives in [TIL](../til/SKILL.md).
Moving a thread to another repository lives in [Transfer](references/transfer.md).
The shape lives in [The Lever and the Tape](../../../patterns/the-lever-and-the-tape.md).

```mermaid
flowchart TD
	START["bye dove"] --> EVIDENCE["Read Intent · Changes · Decisions · Validation"]
	EVIDENCE --> GROWTH{"Growth"}
	GROWTH -- Together --> NOW["Keep one Now Part"]
	GROWTH -- Split --> SPLIT["Keep every Part · Mark one Now"]
	GROWTH -- Unclear --> CHECK["Make Next the focused Check"]
	NOW --> WRITE["Replace .handoff.md"]
	SPLIT --> WRITE
	CHECK --> WRITE
	WRITE --> REPORT["Report where the Handoff Lives"]
	REPORT --> TIL["Write Three-act TIL Recap"]
	TIL --> STOP["Stop · Do not Continue Work"]
```

## When it Runs

Invoke when the user says `bye dove`, asks to stop,
or requests a handoff for the next session.
Do not use it when the current thread moves to a paired repository
and continues in the same conversation; use [Transfer](../bye-bye-bye/references/transfer.md).

## Evidence

Read only the current thread and current repository state:

1. **Checkpoint** — `.handoff.md` when it holds the current working snapshot.
   Confirm it against the thread and repository state; never trust stale claims.
2. **Intent** — the ask that still explains the work.
3. **Changes** — staged, unstaged and untracked paths,
   plus the relevant change in each affected file.
4. **Decisions** — choices the next session must preserve.
5. **Validation** — checks already run and their result.
6. **Growth** — whether the work is `Together`, `Split` or `Unclear`.

Do not reconstruct old history unless the current thread refers to it.
Do not review the code or invent work that was not discussed.

## Write the Handoff

Write `.handoff.md` at the repository root.
Replace its content when it already exists;
one repository holds one active handoff.
Expand a compact checkpoint into this full closing shape.

Use this shape:

```markdown
# Handoff

**Intent** — the one Outcome being pursued.

**Done** — durable Work already completed.

**Open** — the unresolved Decision, edit or validation.

**Blockers** — what prevents progress and what would clear it, or `None`.

**Growth** — Together, Split or Unclear.

**Now** — the one Part to resume first.

**Later** — deferred Parts, or none.

**Files**
- `path` — Added, Modified, Deleted or Renamed.
  What changed, why it matters, and the pending Detail needed to continue.

**Related repositories** — directly related repo/worktree, branch, state and relevant paths or commit; otherwise `None`.

**Logs** — source, date and session/record ID for needed cross-repo context; `Unavailable` if relevant logs cannot be read, otherwise `None`.

**Transfer** — `None`, `Prepared for manual copy to <destination or Not specified>`, or `From`/`To` a repository handoff; only the receiver owns the active `Next` after transfer.

**Validation** — the Command and its result, or Not Run.

**Next** — one concrete Action.
```

The files section makes the handoff usable without repository access.
List every file affected by the active work, including already committed files
the next session must understand. For each one, name its state and
summarize the relevant change. Include a small exact snippet when names,
values, signatures or unfinished text cannot be recovered reliably from prose.
Do not copy a whole file or a large diff.

Keep claims factual and paths repository-relative.
Mark uncertain claims as `Inferred`.
For related repositories, inspect only work named in the active thread.
Record log references and the event needed to resume, not raw logs.
When closing a transferred thread, preserve the `Transfer` direction from
[Transfer](../bye-bye-bye/references/transfer.md) and the pointer to the repository
that owns the active `Next`.
Never store secrets, tokens, terminal history or full conversation text.

When growth is `Split`, preserve every part
but mark exactly one as `Now`.
When growth is `Unclear`, make `Next` the focused check
that can separate the intents.

## What it Returns

After writing, report where the handoff lives, then end with a three-paragraph
TIL recap of the session. Follow [TIL](../til/SKILL.md)'s window and legibility
rules; the recap is the final content, with no sign-off or offer after it.
Do not repeat the full handoff in the recap.

```text
✅ Handoff Written to .handoff.md

We began by… [Act one: the purpose or question that brought us here.]

Then… [Act two: what changed, was decided or became clear.]

Now… [Act three: where we left the work and what comes next.]
```

## Bounds

- Never commit or push the handoff.
- Never stage files.
- Never continue implementation after writing it.
- Never hide failed or missing validation.
- Never include unrelated dirty paths.
- Never assume the next session can open an affected file.
- Never leave two parts marked `Now`.
