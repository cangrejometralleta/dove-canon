# Session Handoff

> Provisional. Written from practice, not yet weathered.

- Write the handoff when a session closes or a thread moves to another
  repository. Not after each turn or step.
- A session cut short is resumed from its own conversation.
- Git alone does not carry what is still pending, what was authorized
  or why a path was taken. The handoff does.
- Each repository holds one current handoff. A transfer may be prepared as a
  copy-ready handoff when the destination path is unknown; the receiver
  owns the active `Next` after the handoff is copied there.
- A transfer has one default path: return a copy-ready receiver handoff.
  Do not ask for a destination path or present transfer modes as choices.
- The receiver handoff is a small context graph: `Intent` connects to the
  evidence, open question, relevant references and exactly one `Next`.
- The handoff records the active thread, never the whole conversation.
  Name unrelated dirty paths only to exclude them.
- Record another repository only when its work affects the active thread.
  Identify its path or `owner/repo`, branch or worktree, relevant commit
  and changed paths; do not scan neighboring repositories.
- When related-repository work needs history to resume, logs names the source,
  date and session or record ID, plus the event to recover. Say `Unavailable`
  when that log matters but cannot be read, and `None` when it does not apply.
- Never copy log contents, terminal history, secrets, tokens or conversation text.
- [ByeByeBye](../.agents/skills/bye-bye-bye/SKILL.md) closes a session.
  [Transfer](../.agents/skills/bye-bye-bye/references/transfer.md) prepares a
  copy-ready receiver handoff without requiring its path. Transfer keeps the
  session open; the source handoff records that the copy is pending.
- Never store secrets, tokens, terminal history or full conversation text.

This rule is *Provisional*.  
It came from one practice and has not yet survived a second.
