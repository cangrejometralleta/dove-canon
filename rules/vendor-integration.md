# Vendor Integration

- Keep shared instructions in one canonical source.
  Vendor directories must not hold independent copies.
- Expose that source through relative symbolic links
  where the tool supports them.
- Add only the metadata and format adapter each vendor requires.
  The adapter points to the instructions; it never repeats them.
- The same rule unbrands the words:
  [Unbrand](unbrand.md) keeps the vendor out of the work.

## One Source, every Entrance

This repository keeps agent instructions in `.agents/agents/`
and skills in `.agents/skills/`.
Every vendor entrance resolves to one of those two directories:

```text
CLAUDE.md      -> AGENTS.md
GEMINI.md      -> AGENTS.md
.claude/agents -> ../.agents/agents
.claude/skills -> ../.agents/skills
.codex/agents  -> ../.agents/agents
.gemini/agents -> ../.agents/agents
.github/agents -> ../.agents/agents
.github/skills -> ../.agents/skills
```

Codex reads `.agents/skills/` where it already lives, and needs no link.
An entrance that repeats what the client already finds is clutter,
so count the missing entrances, never the symmetrical ones.

`CLAUDE.md` and `GEMINI.md` are entrances too. Each client looks for its name,
and the link hands it `AGENTS.md` instead of a second copy to drift.

The shared Markdown defines the agent's voice and behavior.
The small TOML adapter identifies the Codex agent
and instructs it to read that markdown before it talks.

The workflow songs mark session operations — open, continue, commit and close —
so they are easy to recall.
[yo-yo-yo](../.agents/skills/yo-yo-yo/SKILL.md) Opens the session.
[next-episode](../.agents/skills/next-episode/SKILL.md) Advances one step.
[push-it-to-the-limit](../.agents/skills/push-it-to-the-limit/SKILL.md) Handles commits, the final push and the deploy.
[bye-bye-bye](../.agents/skills/bye-bye-bye/SKILL.md) Closes with a handoff.
The name recalls *Push It to the Limit* by Paul Engemann: validate each group,
then send successful commits upstream.

```mermaid
flowchart TD
    Claude["Claude · .claude/agents"] -->|Symbolic Link| Shared[".agents/agents"]
    Codex["Codex · .codex/agents"] -->|Symbolic Link| Shared
    Copilot["Copilot · .github/agents"] -->|Symbolic Link| Shared
    Shared --> Markdown["dove.md<br/>Shared Instructions"]
    Shared --> Adapter["dove.toml<br/>Codex Adapter"]
    Adapter -->|Instructs the Agent to Read| Markdown
```

A link shares files; it does not convert formats.
The TOML reference is an instruction to the agent,
not an automatic markdown import.

## Keep the Boundary small

- Edit shared behavior in the canonical source only.
  Vendor adapters hold discovery metadata and loading instructions.
- Link only the shared subdirectory.
  Keep vendor settings and local secrets outside it.
- Validate link targets and adapter syntax after a change.
  Verify discovery in the target tool before claiming runtime support.

When a tool cannot follow a link or read the shared source,
generate its required file from that source.
Mark the output as generated; never maintain a second copy by hand.

The file integration follows the same boundary as
[Providers](providers.md): the shared contract owns the meaning,
and the vendor addition only adapts the entrance.
