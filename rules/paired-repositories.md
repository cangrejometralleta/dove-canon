# Paired Repositories

> Provisional. Written from practice, not yet weathered.

- Two repositories that change together name each other.  
  Each root `MEMORY.md` holds a *Paired Repositories* section.
- The section records the path, never the story.  
  One path, one line of role, and `owner/name` where the path does not say it.
- The pair is symmetric.  
  If A lists B, B lists A, in the same words.
- Write the path relative to this repository, never from a home.  
  A machine changes, the layout between the two checkouts does not.
- When both checkouts are present, do not ask again.  
  Read the section, check the path exists, and work across the boundary.
- A path in memory is a claim, not a fact.  
  Verify it before editing another repository, and fix the section when it lies.
- The Canon teaches the habit, never keeps the addresses.  
  A repository that adopts Dove Canon records its own pairs;
  this one does not list them.

## What the Section Looks Like

```md
## Paired Repositories

These repositories are commonly worked on locally together. Paths are
relative to this repository:

- `.` — `owner/this-repo`, what it Owns (this repository).
- `../../owner/other-repo` — what it Owns.

For changes across their boundary, inspect and update both repositories using
these paths. Do not ask the user for their locations again when both checkouts
are present.
```

## Why a Memory and not a Question

The boundary between two repositories is where a change breaks.  
An agent that does not know where the other side lives will edit one half
and guess the other.

Asking costs the person the same answer, every session.  
A line in `MEMORY.md` costs one edit, once.

This rule is *Provisional*.  
It came from one pair, and has not yet survived a second.
