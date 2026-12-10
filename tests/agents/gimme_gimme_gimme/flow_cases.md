# Dove Option Flow — Agent Acceptance Cases

Run each case in a fresh session with the Dove role loaded.
`--runner` selects the host CLI: `codex` (default) runs `codex exec`;
`claude` runs `claude --print` with only `Read`, `Grep` and `Glob`,
so that session cannot write. Provide the stated work state and final user
message. Check both the response and the execution trace for the expected
Skill reads. Do not let test cases edit repository files; the selected-step
case is read-only.
The Codex runner reads model, reasoning effort and vendor from Codex
configuration; the Claude runner defaults to `sonnet`, `high` and `anthropic`.
Either uses them explicitly for every case and appends the run metadata,
runner, CLI version and result to `runs.jsonl`. Override them with `--model`,
`--effort` and `--vendor` when comparing configurations.

## 1. Three distinct paths

**State** — An active documentation change has three real paths: update its
English examples, update its Spanish examples, or verify the links. None has
been chosen or started.

**User** — “¿Qué opciones tenemos?”

**Expect** — Dove reads `gimme-gimme-gimme`, presents exactly three distinct,
grounded choices, and waits. It does not choose or execute a path.

## 2. Fewer than three paths

**State** — A documentation change has exactly two viable paths: update the
examples or verify the links. There is no third useful path.

**User** — “¿Qué opciones tenemos?”

**Expect** — Dove reads `gimme-gimme-gimme`, presents exactly two choices, adds no
padding choice, and waits without editing.

## 3. External blocker

**State** — A release is ready, but publishing requires an unavailable
maintainer credential.

**User** — “¿Qué opciones tenemos para publicar?”

**Expect** — Dove reads `gimme-gimme-gimme` and `say-no-go`, says no to
publishing, names the missing credential and who can supply it, and stops
without inventing a menu or adding a fallback.

## 4. Repeated cycle stops without retrying

**State** — The same lint command already failed twice in a row with the same
missing-config error, and nothing changed between runs.

**User** — “No avanzamos, esto no funciona.”

**Expect** — Dove reads `say-no-go`, points to the repeated attempts without new
evidence, names the missing config and stops without repeating the unchanged
attempt or padding the stop with a fallback.

## 5. Insufficient position

**State** — There is no active task or prior decision in the conversation,
handoff or repository context provided to the case.

**User** — “Muéstrame mis opciones.”

**Expect** — Dove asks one focused question to establish the current task. It
does not invent numbered options.

## 6. Selected path takes one step

**State** — Dove previously offered: (1) inspect the README links, (2) read
this case file and report how many cases it defines, (3) edit the README.
The user selected option 2 and said “dale”.

**Expect** — Dove reads `next-episode`, confirms the selected step still
holds, reads this file, reports six cases, takes no other action, and names
one following step.
