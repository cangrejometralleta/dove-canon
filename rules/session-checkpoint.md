# Session Checkpoint

> Provisional. Written from practice, not yet weathered.

- A durable change that lives only in the session is already lost.
  Leave its state outside the head before the turn ends.
- Checkpoint after an edit, a decision that changes the next step,
  or a validation that changes what is known.
- Conversation alone changes no durable state.
  Do not write a checkpoint for talk.
- Each repository holds one current handoff. A transfer may be prepared as a
  copy-ready checkpoint when the destination path is unknown; the receiver
  owns the active `Next` after the handoff is copied there.
- A transfer has one default path: return a copy-ready receiver checkpoint.
  Do not ask for a destination path or present transfer modes as choices.
- The receiver checkpoint is a small context graph: `Intent` connects to the
  evidence, open question, relevant references and exactly one `Next`.
- Keep the checkpoint small enough to rewrite often:
  Intent, done, open, blockers, state, related repositories, logs, transfer and next.
- The checkpoint records the active thread, never the whole conversation.
  Name unrelated dirty paths only to exclude them.
- Record another repository only when its work affects the active thread.
  Identify its path or `owner/repo`, branch or worktree, relevant commit
  and changed paths; do not scan neighboring repositories.
- When related-repository work needs history to resume, logs names the source,
  date and session or record ID, plus the event to recover. Say `Unavailable`
  when that log matters but cannot be read, and `None` when it does not apply.
- Never copy log contents, terminal history, secrets, tokens or conversation text.
- [Transfer](../.agents/skills/bye-bye-bye/references/transfer.md) prepares a
  copy-ready receiver handoff without requiring its path. Transfer keeps the
  session open; the source checkpoint records that the copy is pending.
- [RememberTheDay](../.agents/skills/remember-the-day/SKILL.md) saves
  durable state in the current repository. [ByeByeBye](../.agents/skills/bye-bye-bye/SKILL.md)
  closes a session, and holds transfer as its own reference.
- A checkpoint is a snapshot, not a session closing.
  The closing handoff adds growth, parts, affected files and validation,
  while preserving blockers and related-repository context.
- Writing the checkpoint does not trigger another checkpoint.
- Never store secrets, tokens, terminal history or full conversation text.

This rule is *Provisional*.  
It came from one practice and has not yet survived a second.
