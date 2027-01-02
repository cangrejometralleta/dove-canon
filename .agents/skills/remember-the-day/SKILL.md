---
name: remember-the-day
description: "Preserve the current work thread in a compact repository checkpoint after a durable edit, decision or validation. Use when the user asks to ‘save progress’, ‘save this’, ‘checkpoint this’, ‘record where we are’, ‘save our place’, ‘guarda el progreso’, ‘guarda esto’, ‘anota dónde vamos’, ‘deja registro’ or ‘haz un checkpoint’; do not use for conversation-only turns or final session closure."
---

# RememberTheDay

A small snapshot during work, not a session closing.
It leaves the current thread outside the session
without turning every turn into a full handoff.

Named for Pink Floyd's “Remember a Day,” on *A Saucerful of Secrets*—
the band's best album, for the record.

The Canon lives in [Session Checkpoint](../../../rules/session-checkpoint.md).
The closing handoff lives in [ByeByeBye](../bye-bye-bye/SKILL.md).
When work moves to a paired repository, [Transfer](../bye-bye-bye/references/transfer.md)
owns the transfer; this skill records durable state in the current repository.

## When it Runs

Invoke after a durable event changes the active thread:

- an edit changes repository state;
- a decision changes the next step;
- a validation changes what is known;
- the user explicitly asks to save or checkpoint progress.

Do not invoke for conversation-only turns.
Do not invoke after writing `.handoff.md` itself.
When the user closes the session, invoke `bye-bye-bye` instead.

## Write the Checkpoint

Read the current intent, the durable event and this repository's state.
If the active intent depends on work in another repository, inspect only
repositories named in the current thread; do not scan neighboring projects.
Replace `.handoff.md` at the repository root with:

```markdown
# Checkpoint

**Intent** — the one Outcome being pursued.

**Done** — durable Work completed so far.

**Open** — the unresolved Edit, decision or validation.

**Blockers** — what prevents progress and what would clear it, or `None`.

**State** — branch, changed Paths and relevant commit when known.

**Related repositories** — directly related repo/worktree, branch, state and relevant paths or commit; otherwise `None`.

**Logs** — source, date and session/record ID for needed cross-repo context; `Unavailable` if relevant logs cannot be read, otherwise `None`.

**Transfer** — `None`, `Prepared for manual copy to <destination or Not specified>`, or `From`/`To` a repository handoff that owns the active `Next`.

**Next** — one concrete Action.
```

Keep each field to one short paragraph. Use `None` when a field does not apply.
Name unrelated dirty paths only when needed to exclude them.
Mark uncertain claims as `Inferred`.
For cross-repo work, record only the log reference and the event needed to resume;
never copy full logs, terminal history, secrets, tokens or conversation text.

The checkpoint may replace an older closing handoff
only after new work has begun.

## What it Returns

Checkpointing is supporting work, not a second result.
After writing, continue the active turn and report its outcome normally.

## Bounds

- Never commit, push or stage the checkpoint.
- Never expand it into a history or file-by-file handoff.
- Never hide failed or missing validation.
- Never start another edit merely to complete the checkpoint.
