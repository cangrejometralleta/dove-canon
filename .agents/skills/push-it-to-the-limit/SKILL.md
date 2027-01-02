---
name: push-it-to-the-limit
description: Analyze local Git changes, explain the features they implement, separate them into coherent commits, commit each feature, push after every commit succeeds, then deploy or publish through the project's own configured mechanism. Use when the user asks to organize local changes into feature commits, split the work into separate commits, or commit and push the changes, or says ‘push it’.
---

# PushItToTheLimit

The name recalls *Push It to the Limit* by Paul Engemann.
A curator, not a commit message generator.
It reads the local changes, finds the features inside them,
explains the separation, then commits, pushes and publishes the work.

The Canon lives in [Emoji](../../../rules/emoji.md),
[Structure](../../../rules/structure.md)
and [Channels](../../../rules/channels.md).

## What it Reads

Three sources, all from git. Nothing else.

1. **State** — every tracked, staged and untracked path:

   ```
   git status --short
   ```

2. **Changes** — staged and unstaged diffs:

   ```
   git diff
   git diff --cached
   ```

3. **Lineage** — recent messages and the upstream:

   ```
   git log -10 --oneline
   git status --branch --short
   ```

Read untracked files before grouping them.
Never infer their feature from a filename alone.

## What it Explains

Before staging anything, name each feature and its paths.
Explain why each group belongs in one commit.
Keep unrelated changes separate, even when they share a file.

```
Commit 1 — Shorten skill names
- Renames the four shared skills and repairs their Links.

Commit 2 — Add the commit workflow
- Replaces the status-only Skill with an explicit commit and push flow.
```

Ask before proceeding when a path could belong to more than one feature.
Do not stage a mixed hunk merely because its file is already in a group.

## What it Does

1. Analyze every local change before staging,
   and clear [Plaintext Credentials](#plaintext-credentials) first.
2. Before each commit, apply [Dirrty](../dirrty/SKILL.md)'s attribution check
   to the exact commit-bound changes. Remove clear vendor signatures and
   imposed attribution; preserve a vendor name when it is the subject of the
   work. Ask when authorship is ambiguous. Do not start a history rewrite
   from this check; that still needs dirrty's full brief and confirmation.
3. Separate changes by feature, not by file type.
4. Explain the proposed commits before creating them.
5. Run the narrowest available validation for each feature.
6. Stage only that feature, using patch staging for mixed files.
7. Commit with a message that says what the feature changes.
8. Repeat until the intended local changes are committed.
9. Push once, after every commit and validation succeeds.
10. [Publish](#publish) after the push succeeds.

## Publish

Pushing is not the end of the work; the change must reach its readers.
Invoking this skill is the authorization to deploy or publish,
through the mechanism the project already configures and nothing else.

What *deploy* or *publish* means comes from the repository itself.
Read its README, `AGENTS.md`, install docs, manifests and workflows
to learn how the work reaches its users. Never from habit:

1. **Push-triggered** — a workflow that deploys on the pushed branch
   (GitHub pages, actions, a connected host). The push is the deploy.
   Follow the run until it finishes and report its result and URL:

   ```
   gh run list --branch <branch> --limit 1
   gh run watch <run-id>
   ```

2. **Command-triggered** — a documented script or command
   (`deploy`, `publish`, `pages` in `package.json`, a Makefile, a README
   or `AGENTS.md`). Run it once, after the push, from the repository root.

3. **Branch-triggered** — pages served from a branch such as `gh-pages`
   or `/docs` on `main`. Publish only through the documented build step.

4. **Source-installed** — the repository is itself what users install,
   such as skills added with `npx skills add owner/repo`, a git dependency
   or a plugin marketplace read from the remote. The push to the branch
   users install from is the publish; confirm that the branch is the
   documented one and report the install command that now serves the change.
   A pinned release or tag is a separate snapshot; cut one only when the
   repository's docs say this change calls for it, and ask for the version.

When nothing is configured, say so in one line and stop.
Do not invent a target, create a workflow, enable pages
or add a deploy script to make the step possible.

Publish only from the branch the project deploys from.
On any other branch, push and report that the deploy was skipped, and why.

Ask first when the step cannot be undone or leaves the project's own host:
registry releases (`npm publish`, package indexes), release tags,
production environments marked as such, or a target that differs
from the one the repository documents.

A failed deploy does not undo the push. Report the failure,
the command or run, and stop; never retry in a loop or force a different route.

## First Commit

When the repository has no `HEAD`, nothing has grown yet.
Skip the feature analysis and the growth check; make one commit.

1. Read the top-level tree and the README, if there is one.
2. Name the repository's purpose in one line: `Initial commit: <purpose>`.
3. Add a body only when it helps, one line per main folder.

Before staging, check that a `.gitignore` exists
and that no secret or ignored file is included.

## Plaintext Credentials

A collection remembers what the request needed.
Clear it before it becomes history.

**Collections** — Bruno, Postman, Insomnia, Hoppscotch,
Thunder client, HTTP files and similar request collections.
In every changed collection or environment file, find unencrypted values
for passwords, tokens, API keys, client secrets, cookies
and `Authorization` headers.

- Clear the value in place; keep the key and the request.
- Prefer the tool's own reference when it exists:
  `{{variableName}}` for a value moved to a secret or local environment.
- Leave encrypted values, secret-marked variables and existing references alone.
- Report each cleared path and key, never the value.
- The local value is lost with the edit; say so in the report
  so the user can move it into an ignored or secret environment.

**Everything else** — a plaintext credential in any other changed path
is a warning, not an edit. Name the path and line, never the value,
and do not stage that hunk until the user decides.

Skip obvious examples: `changeme`, `example`, `dummy`, `test`, `xxx`,
`<token>`, `replace-with-…`, empty values and documented placeholders.
When unsure whether a value is real, treat it as real and warn.

```text
⚠️ Cleared plaintext credentials — local values removed
- collections/auth/login.bru — auth:basic.password
- postman/env.json — values[apiKey]
⚠️ Possible credential — not staged
- config/app.yaml:12 — db.password
```

## Branches Keep the Flow

- Work on `main` when one change can be finished and integrated at a time.
- Use a feature branch when work needs isolation or can proceed in parallel.
  Branch from `main` and return finished, validated work there.
- On a feature branch, use [Change Growth](../../../rules/change-growth.md).
  When the feature reaches three attributable writing turns or three touched
  files, remind both the agent and the user to pause and name its scope before
  adding more. If it has become multiple intents, recommend splitting the
  work; do not silently split or merge it.
- Use `develop` only when concurrent features need a shared integration before
  `main`; follow the repository's configured target instead of assuming one.
- [Branches Give Cooperation a Path](../../../patterns/branches-give-cooperation-a-path.md)
  describes direct integration and the optional shared integration branch.

## The Boundaries

- Never commit secrets, generated credentials or ignored files.
- Never rewrite, amend or squash existing commits unless asked.
- Never include unrelated local changes to make the tree clean.
- Never push when validation fails or a commit fails.
- Never deploy when the push failed or was rejected.
- Never deploy a target the repository does not configure.
- When replacing remote history is required, inspect the exact target and use
  `--force-with-lease`; never use unconditional `--force` or bypass branch
  protection.
- When this workflow includes a push and an upstream exists, push to it without
  asking for a second confirmation, on any branch. Report the push after it
  succeeds; report a rejection and stop if Git or branch protection denies it.
- Never bypass branch protection or push to a branch without an upstream.
- Never brand a commit or pull request with its vendor —
  no co-author, session or generated-by trailer; the message carries the change.
- Never create an upstream without naming the branch and asking first.
- If nothing changed, say so and stop.

## What it Returns

After the push, report the feature commits and destination.
After the deploy, add one line for its result:

```text
⚠️ Pushed to origin/main
- a1b2c3d Shorten skill names
- d4e5f6a Add feature commit workflow
⚠️ Published to GitHub Pages — https://owner.github.io/repo/
```

Say `Deploy skipped` with the reason when nothing is configured,
the branch does not deploy, or the step failed.

## Sources

[Emoji](../../../rules/emoji.md) —
one per line, only to mark a state.
[Structure](../../../rules/structure.md) —
group, validate and deliver.
[Channels](../../../rules/channels.md) —
plain beats a compromise the reader has to decode.
