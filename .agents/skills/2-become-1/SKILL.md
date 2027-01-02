---
name: 2-become-1
description: "Assess whether an accumulating change still serves one intent or has grown into multiple changes. Use after three attributable writing turns or three files touched, before more work compounds the scope, and before a deletion or radical change to Brief its impact by intent. This is a change-growth check, not a code review."
---

# 2Become1

The name recalls *2 Become 1* by the spice girls.
It asks the song backwards: when two intents have become one change, say so.

A reader of scope, not a reviewer of code.
It asks whether one change is still one change,
or whether a second intent has started living inside it.

The Canon lives in [Change Growth](../../../rules/change-growth.md).

## What it is not

This skill does not find bugs, rank findings or judge code quality.
It does not replace tests, static analysis or a code review.
It reads the growth of the change: intent, turns and touched paths.

## The baseline

Before the first edit in a thread, record:

1. **Intent** — the one change the user asked for.
2. **State** — staged, unstaged and untracked paths already present.
3. **Count** — zero writing turns and zero paths touched by the agent.

Existing dirty paths belong to the user until the agent edits them.
Once touched, they count as attributable paths,
but their earlier changes remain outside the growth check.

## When it triggers

Suggest this skill when either threshold is reached:

- three turns that wrote or deleted files;
- three distinct files touched by the agent.

Use whichever happens first.
Do not count reads, questions, planning, commands with no mutation
or validation-only turns.

Finish the current focused validation before suggesting the check.
The suggestion opens the next thread; it never interrupts this one.

## What it reads

Read only the evidence needed to reconstruct growth:

1. The original intent and decisions made since it.
2. The dirty baseline captured before editing.
3. The agent-attributable paths and writing turns.
4. The current diff for those paths.

An intent owns deltas, not files.
Assign by path first; open the deltas only of a file
that serves more than one intent. The threshold still counts files.

Do not absorb unrelated dirty work into the change.
Do not broaden into a repository-wide code review.

## What it asks

Three questions:

1. Does one intent still explain every attributable edit?
2. Did a second responsibility, deliverable or boundary appear?
3. Can the next step be named without joining two actions?

If all edits still serve one intent, the change is `Together`.
If two intents compete, the change is `Split`.
If the evidence cannot separate them, the change is `Unclear`.

## What it does

### Together

Name the intent that still holds the change.
Reset both threshold counts and continue from a new baseline.

### Split

Name each intent and its attributable paths, splitting a shared file by delta.
Recommend which one remains the current thread
and which one waits or becomes a separate commit.
Do not move hunks, stage files or commit unless separately asked.

### Unclear

Name the one boundary that prevents separation.
Ask one question or inspect one nearby diff that can resolve it.
Do not continue writing while the change remains unclear.

## Before a removal

The same metric, read forward: files per intent, before they leave.
Use it before removing code, stories or logic, or before a revert.

Deltas are assigned as above.
Two intents in one removal are a `Split`, briefed one at a time.

Count, for each intent:

1. **Goes** — the paths and deltas it removes.
2. **Becomes** — what is left in their place, or nothing.
3. **Inbound** — imports, links, tests, docs or stories still pointing at them.
4. **History** — whether Git still keeps it.

One to three files is `Small`. More than three is `Massive`,
the same threshold that triggers a growth check.
A broken inbound reference is named at any scale.

```text
⚠️ Impact: Massive — Remove role coloring

Goes: roles/ package, 2 inks, role drawing in render.go, roadmap story
Becomes: code blocks in one flat color; story gone
Files: 9 · Inbound left: 0 · History: kept in bc1f859

Confirm to proceed.
```

Wait for the answer. A yes covers the brief, nothing beyond it.
Never delete before the yes, and never merge two intents to keep the brief short.

## What it returns

Keep the result about growth, never quality:

```text
⚠️ Change growth: Split

Intent 1 — Rename Dove
- Agent metadata and shared references.

Intent 2 — Preserve session continuity
- Reload reminder and handoff workflow.

Continue Intent 1. Leave Intent 2 for its own thread.
```

Never report findings, severities or code defects.
Never call this a code review.
