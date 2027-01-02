# Unbrand

A finder of the name an agent left behind, not a rewriter.
It knows the marks, counts them, and fixes what the rule says is wrong.
The history rewrite goes to [Dirrty](../SKILL.md),
which holds the bundle, the confirmation and the push.

The rule lives in [Unbrand](../../../../rules/unbrand.md),
and the shape of the tree in [Vendor Integration](../../../../rules/vendor-integration.md).
History is appreciated, so a rewrite stays a last resort.

## Call

`/dirrty unbrand <vendor> [history|shape]`, as in `/dirrty unbrand claude shape`.

The vendor names a file in `unbrand/`:

| Vendor | Reference |
|---|---|
| `claude`, `anthropic` | [anthropic-claude.md](unbrand/anthropic-claude.md) |
| `gemini`, `google` | [google-gemini.md](unbrand/google-gemini.md) |

A vendor without a file is not guessed:
stop, say so, and ask the user for its identities, trailers and paths.
No mode means both surfaces, counted first and fixed one at a time.

`leave`, removing a vendor's entrances altogether, is not built.
Say what it would remove, and stop.

## Each reference holds

- **History marks** — identities, trailers, the detect, the mailmap and the callback.
- **Tree marks** — entrance paths, the context file, the settings files.
- **Leave alone** — what the rule keeps, and what is not branding.

## History

1. **Count** — run the reference's detect over every ref, counts only.
2. **Brief** and **confirm** — as [Dirrty](../SKILL.md) asks.
   The brief names the identity each vendor-marked range becomes,
   proposed from `git config`, never assumed.
   Whoever authored the work keeps it; the user confirms or corrects each one.
3. **Rewrite** — `git-filter-repo` through the reference's mailmap and callback.
4. **Verify** — the same counts at zero, then the purge verify.

## Shape

A vendor entrance is a link, never a copy: the vendor finds its folder,
and the instructions stay in `.agents/`. The check keeps that shape, never removes the entrance.

Classify every path the reference names, and every other entry in `.agents/`:

| Class | Example | Fix |
|---|---|---|
| Entrance | `.claude/skills`, a symlink | Keep it. Check it resolves into `.agents/`. |
| Adapter | `.agents/agents/dove.toml` | Keep it while it is small and points to the shared markdown. |
| Copy | a real folder where a link belongs | Move the content into `.agents/`, replace it with a relative link. |
| Stray | a vendor file inside `.agents/` | Move it out beside the vendor's own folder. Never delete it. |
| Settings | `.claude/settings.json` | Leave it. It is the user's. |
| Signature | a vendor name as author in a file or comment | Remove it where it is only the author. |

Detect, with counts and paths only:

```bash
# entrances: link, broken link, copy or absent
for p in <paths from the reference>; do
  if [ -L "$p" ]; then [ -e "$p" ] && echo "link   $p -> $(readlink "$p")" || echo "broken $p"
  elif [ -e "$p" ]; then echo "copy   $p"
  else echo "absent $p"; fi
done
# strays: anything in .agents/ that is not agents/ or skills/
find .agents -mindepth 1 -maxdepth 1 ! -name agents ! -name skills
```

A link target is relative, so the tree travels.
An entrance the client already finds is clutter, not a gap: do not add it.
A link does not convert formats; check the vendor reads the shared file before claiming support.

A fix that moves or replaces a file needs a brief and the final confirmation.
It changes the working tree only: no commit, no push, no stage.
Reporting a class changes nothing.

## Gotchas

- `git filter-repo --refs` takes literal ref names, never globs.
  A glob parses zero commits and exits zero.
  Build the list with `git for-each-ref`, and skip `refs/remotes/origin/HEAD`.
- Use `--partial`, so the remote and the other refs stay.
- Rewrite every branch, tag and remote-tracking ref in one pass,
  so a commit keeps one new ID wherever it appears.
- `filter-repo --force` ends with a hard reset.
  Back up an uncommitted file first, and restore it after.
- Look at `git worktree list`.
  A linked worktree on a detached old commit keeps the old history reachable,
  and a prune will not remove it. Name it in the brief.
- `refs/archived-worktrees/*` and `refs/stash` can carry old commits too.
- Run the commands under an explicit `bash`.
- A force push is one branch per push,
  each with `--force-with-lease=<branch>:<old-id>`, from the rewritten remote tip.

## Bounds

- Never rewrite history without the final confirmation of [Dirrty](../SKILL.md).
- Never push, prune, move or remove what the brief did not name.
- Never delete a commit; the identity is replaced, the work stays.
- Never delete a vendor settings file, and never touch `.claude/settings.json`.
- Never edit the permission rules to make a fix pass.
- Never run a rewrite from a subagent: the final confirmation is the user's to give.
- Report counts and states, never the lines matched.

## What it Returns

```text
✅ Unbrand verified — Anthropic and Claude
- History: 0 Trailers, 0 Identities across every ref
- Shape: 5 Entrances ok, 0 Copies, 0 Strays
- Trees: identical, commit counts equal
- Remote: Force push performed | Not performed
- Recovery bundle: Retained until the user asks
```
