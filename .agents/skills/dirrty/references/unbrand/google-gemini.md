# Google and Gemini

The paths below come from the Gemini CLI documentation.
Verify discovery in the tool before claiming a fix works.

## History marks

None established. No Gemini identity or trailer has been seen in this repository,
and none is guessed: a pattern such as `google` would match humans.

If the user names one, add it here with its detect, mailmap and callback,
in the shape of [anthropic-claude.md](anthropic-claude.md).
Until then, the history surface reports `no marks known` and stops.

## Tree marks

**Entrances**
- `GEMINI.md` -> `AGENTS.md`, a symbolic link, as `CLAUDE.md` is.
  Present in this repository.
- `.gemini/agents` -> `../.agents/agents`. Present in this repository.

**Not an entrance** — `.gemini/skills`.
The client discovers skills in `.agents/skills/` where they already live,
so a link there repeats what it finds. Count it as clutter, never as a gap.

**Settings** — `.gemini/settings.json`, and the user-level `~/.gemini/`.
They are the user's. Never touched, and `~/.gemini/` is outside the repository.

## Leave alone

- A collaborator's own identity: only the vendor's imposed marks leave, see [Unbrand](../../../../../rules/unbrand.md).
- A `.gemini/commands` folder: it holds the user's own slash commands.
- The format difference: a Gemini agent file has its own frontmatter.
  A link shares the file and does not convert it, so `.agents/agents/dove.md`
  may need a small adapter before Gemini reads it (`Inferred`).
  Report it; never rewrite the shared markdown for one vendor.

## Keep it out

Not established. Check the Gemini CLI settings for an attribution switch
before claiming one, and say so if there is none.
