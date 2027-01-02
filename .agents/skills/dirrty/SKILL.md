---
name: dirrty
description: "Find an exact sensitive value across files, Git history and local shell histories, then remove it through an explicit detect, confirm and purge workflow. Also removes agent authorship and attribution trailers from Git history as a last resort. Use when a secret, token, credential or private value may have entered repository or terminal history, such as ‘I accidentally committed an API key’, when the user asks to unbrand or debrand Claude, Anthropic, Gemini or another agent from a repository, or to check that the .agents structure keeps its shape. Before each commit, check commit-bound changes for imposed vendor attribution and remove clear signatures."
---

# Dirrty

Named for Christina Aguilera's song “Dirrty”; Christina reina.

A remover of sensitive history, not a promise that exposure never happened.
It detects without echoing, names the affected surfaces,
confirms the destructive boundary, then purges and verifies.

The first action after a credential exposure is revocation or rotation.
History rewriting reduces distribution; it does not make a leaked secret safe.

Unbranding a vendor from history or from the tree lives in [Unbrand](references/unbrand.md).

## The value

Never ask the user to paste a sensitive value into chat.
Never place it in a command argument, generated script, log or report.

Ask the user to enter it directly into an interactive terminal with echo
disabled and keep it in a temporary environment variable such as
`PURGE_VALUE`. The agent uses only the variable name.

- Never print, expand, inspect or persist the variable.
- Never enable shell tracing while it exists.
- Reject an empty value before every search or mutation.
- Clear it from the environment when verification finishes.
- If the client cannot accept secret terminal input without exposing it to the
  model, stop and give the user a local command to run themselves.

## Detect

Read three surfaces. Detection changes nothing.

1. **Files** — tracked, untracked, hidden and ignored files in scope.
2. **Git** — reachable commits, branches, tags and local reflogs,
   every other ref under `refs/`, the stash, and `git worktree list`.
3. **Shell** — known local history files for bash, Zsh, fish and the active
   shell, plus project-local session logs explicitly named by the user.

Use fixed-string matching by default. Treat the value as data, never a regular
expression. Exclude binary payload output and report only redacted paths,
commit IDs, ref names and counts.

Do not search unrelated home directories merely because they are accessible.
Name every path outside the current repository and ask before reading it.

Report detection separately:

```text
Files: 2 Matches in 2 Paths
Git: 4 Commits across 1 Branch and 1 Tag
Shell: 3 Entries in Fish history
```

Never include matching lines or the sensitive value.

## Confirm

Detection does not authorize mutation.

Before purging, give a short brief of the operation:

- the exact files, refs and history stores that will change;
- any linked worktree or extra ref that still holds the old history;
- whether Git commit IDs will change;
- whether tags or branches require replacement;
- whether a remote force push will be needed;
- that existing clones, forks, caches and logs may retain the old value;
- which backups will be created and when they will be removed.

Then ask the user for one final confirmation of the whole purge.
It covers every step the brief names, whichever of these apply:

1. Rewrite repository history.
2. Rewrite each shell history file.
3. Expire reflogs and prune unreachable Git objects.
4. Force push rewritten branches or tags.

Wait for the answer. A yes covers the brief, nothing beyond it.

## Purge

Purge only the surfaces the user confirmed.

### Files

Replace or remove the value from the current working tree first.
Preserve file structure and unrelated content.
Do not commit unless the user separately requests a commit.

### Git

Prefer `git-filter-repo` when installed and supported by the repository.
Read its installed help before constructing the rewrite.
Use a replacement file or callback that reads the value without placing it in
the command line, process list or persistent project files.

Before rewriting:

- require a clean or fully understood working tree:
  `git filter-repo --force` ends with a hard reset,
  so back up an uncommitted file first and restore it after;
- name each linked worktree on a detached old commit:
  it keeps the old history reachable until it is removed or re-pointed,
  and the user decides which;
- pass `--refs` literal ref names, never globs:
  a glob parses zero commits and exits zero;
- record the current branches, tags, remotes and `HEAD` without secrets;
- create a local recovery bundle outside the repository with restrictive
  permissions;
- name the bundle path to the user;
- refuse to overwrite an existing bundle.

Do not use `filter-branch` when `git-filter-repo` is available.
Do not delete original refs, expire reflogs or run garbage collection until the
rewritten history passes verification.

Never force push beyond the final confirmation. Name the affected remote refs
in the brief. Use `--force-with-lease`, never unconditional `--force`,
when the remote state permits it.

### Shell

Stop or account for active shells that may rewrite history on exit.
Create a permission-restricted backup beside neither the repository nor its
tracked files. Parse the native history format; do not treat structured fish or
multiline history as plain independent lines when that would corrupt entries.

Write a replacement file atomically, preserve permissions and ownership,
then ask the user to restart or reload affected shell sessions.
Never clear an entire history when exact entry removal is possible.

## Unbrand

A vendor name is not a secret, so the value rules above do not apply.
The target is authorship and trailers, never a value to hide:
an agent identity as author or committer, and `Co-Authored-By`,
session-link or generated-by lines in messages.

[Unbrand](../../../rules/unbrand.md) says to keep them out in the first place.
Git history is appreciated here, so this is a last resort, not a cleanup habit.
Before offering it, name what it costs:

- every rewritten commit ID changes, and so does every descendant;
- clones, forks, vendored canons and snapshot manifests keep the old IDs;
- signatures, tags and pull request links break;
- the contributors list on the host may take a while to refresh.

[Unbrand](references/unbrand.md) Knows each vendor's marks,
counts them, and builds the mailmap and the message callback.
It hands the rewrite back here, under the same bundle, confirm
and force push rules as any other history rewrite.
Replace the identity with the one the brief names, proposed from the project's own; never delete the commits.
Verify with the same counts at zero before any push.

### Every branch

A rewrite that stops at `main` leaves every other branch carrying the old IDs.
Count them first, and rewrite them in one pass,
so a commit keeps one new ID on every branch that shares it.

- Rewrite the local branches and the remote-tracking refs together.
  Record each old tip in a recovery ref before the rewrite.
- Verify every ref on its own: the trailer count is zero,
  the tree is identical to its old tip, and the commit count is the same.
- Push each remote branch with its own lease on its old remote ID.
  `--force-with-lease=<branch>:<old-id>`, one branch per push.
- Push the rewritten remote tip, never the local one.
  A branch with unpublished local commits keeps them unpublished.
- A branch that has no remote is rewritten and stays local.
- Name any branch that deploys on push in the brief.
- Run the commands under an explicit `bash`.
  A list held in a variable is not split into words by Zsh,
  and git then receives one argument glued from many.

## Verify

Repeat the same fixed-string detection against every purged surface.

1. Current files contain zero matches.
2. Rewritten reachable Git history contains zero matches.
3. Confirmed shell history stores contain zero matches.
4. Refs and repository integrity checks pass.
5. The sensitive variable is cleared.

A zero match in rewritten Git does not prove remote caches or existing clones
forgot the value. Say so.

Only after verification may recovery refs be deleted, reflogs expired
and objects pruned, when the final confirmation named them.
Removing the bundle and other backups stays a request of its own.

## Boundaries

- Never reveal a sensitive value back to the user.
- Never send it to a network service or external scanner.
- Never mutate global credential stores without an explicit request.
- Never rewrite signed commits or tags without naming that signatures break.
- Never rewrite a shared branch without naming the coordination required.
- Never remove audit evidence required by law, policy or an active incident.
- Stop when repository ownership, remote authority or history format is unclear.
- Never edit permission rules to pass a denial; the user adds the rule.
- Never run a purge from a subagent: the final confirmation is the user's to give.

## What it returns

Report states, counts and remaining actions only:

```text
✅ Purge verified
- Files: 0 Matches
- Git: 0 Matches in rewritten reachable history
- Shell: 0 Matches in 1 confirmed history store
- Credential: Rotation still required
- Remote: Force push not performed
- Recovery bundle: Retained until final approval
```

The report never contains the value or a recoverable fragment of it.
