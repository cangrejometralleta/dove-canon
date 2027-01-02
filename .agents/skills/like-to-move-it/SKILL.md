---
name: like-to-move-it
description: Apply Dove Canon code conventions while writing or refactoring code. For new applications or requirements that change an application's shape, also use the linked design workflow. Use in projects following this Canon or when asked for its Rules.
---

# Like to Move It

The name recalls *I Like to Move It* by reel 2 real.

A portable summary of [Rules](../../../RULES.md).
The Canon lives in [rules/](../../../rules/) — each section its own file.
If a rules file exists in the current repo, it is canonical, and this
skill is only the checklist you carry while writing.

This skill rides along while you write.
For a new application or a requirement that changes its shape,
read [Design Workflow](references/design.md) before implementation.
To hear the pattern under a design or a change, send the
[Dove](../../agents/dove.md) agent —
it reads the explanation and names the shape it keeps making.

## Before returning code, check

Three groups. The line, the boundary, the project.

### The line

1. **Structure** — aim for three-beat functions: receive, transform,
   return. A beat is one thought, not one newline — explicit error
   checks don't count against the three. More beats signal a missing
   abstraction; extract a helper instead of padding one function.

2. **Naming** — `Verb + Noun + context`, three words at most. A name
   past three words means the responsibility is unclear. A variable
   living inside three lines can drop to one word — the scope says the
   rest. A construct names the responsibility: `store`, not
   `storegorm`. A filename may name the guest.

3. **Seams** — break long lines at a real grammatical joint: `&&`,
   `||`, a comma in a list, a dot in a chain. Never break inside a
   unit that reads as one. If a boolean expression needs a break, name
   its parts as local variables instead of splitting mid-expression.

4. **Comments** — stop at the claim. A second clause must add a
   constraint instead of repeating the first in other words. Test by
   deletion: cut the tail and read the head alone. At most one emoji,
   only in output or comments, never in an identifier.

5. **Values** — A number with a meaning carries a name. Read the
   literal alone, out of its line; if it cannot say what it means, it
   wants a name. Look for an existing constant first — the standard
   library, then the framework, then your own. A constant in the core
   must not drag a vendor in.

### The boundary

6. **Providers** — any interface to something outside the core is
   named after the business need it fills, never the vendor behind it:
   `StudentStore`, not `GormRepository`. A port must never leak a
   vendor type, error, or import outside its own file. Prefer a provider's
   native query options (prefix, anchor, ranking) over broad fetches plus
   double filtering; escape user input and map empty `404` answers cleanly.

7. **Layers** — the core names no vendor and no socket. Let the
   compiler hold the boundary: a package the core cannot import beats
   a rule the core agrees to follow. The shapes the layers speak in
   import nothing. Two places hold every vendor: the store and the
   server. Separate pure domain ports and shapes from external client
   packages, keep HTTP handlers free of store adapter imports, and fold
   single-caller glue packages into the layer that owns them.

8. **Shapes** — the entity is never the DTO. Three shapes carry one
   record: the wire (untrusted, weak types), the business (trusted,
   named types), the storage. Bind the wire shape, never the entity.
   The identity comes from the path or the store, and the body has no say.

9. **Failures** — A failure the program expected carries its own
   answer. Declare the answer beside the reason, once, and name the
   failure by the case: `ErrRutTaken`, not `Conflict`. A failure
   carrying no answer was never controlled, and answers five hundred.
   One function turns a failure into a number, and the program holds
   exactly one.

10. **Script / handler** — entry points speak business language only —
    no driver, query, or socket names. A handler answers with a value
    or it fails; it builds no reply and names no status. The route
    declares the happy status. Read it aloud; if it stops sounding
    like a sentence, an abstraction is missing.

### The project

11. **Constants** — sort the value before you place it. Six kinds in
    three pairs: what the code means (global and algorithmic constants),
    what the deployment chooses (environment configuration and deployment
    topology), what comes from outside (domain data and secrets).
    Global constants live in `constants/` and never enter the override
    chain; algorithmic constants stay beside their logic. Validate at
    startup, select the environment explicitly, apply defaults →
    environment file → declared variables, and inject secrets separately.

12. **The declared surface** — `.env.example` is the contract and it is
    committed: required variables live, optional ones commented beside
    the default they replace. `.env` is local and ignored. Precedence
    runs one way — the argument, then the environment, then the default —
    so an exported variable wins over a file.

13. **Tests** — spell the expectation; never read it from the code
    under test. A test that computes what it checks agrees with itself
    and proves nothing. Prove it by mutation: break the declaration
    and watch the test fail. A test name is a use case, not a method
    name. Arrive the way a caller arrives. Keep individual item indexing
    tested apart from full-query caching on partial failures.

14. **Scripts** — every program answers `build.sh` and `run.sh`. Build
    refuses to build what does not pass; run refuses to start what
    will fail at startup; run reads `.env` when present. One function
    per step, named by what it checks, with the calls at the bottom
    one per line. Windows `.cmd` shims (root and subdirectories) only call
    one shared helper (`run-bash.cmd`) with `%*` and return `!errorlevel!`;
    the helper captures `%~dp0` before `shift` and pins `CLOUDSDK_PYTHON`.

15. **Vendor integration** — keep shared instructions in one source.
    Use relative links for supported vendor entrances and small adapters
    for required formats. Generate unsupported copies from that source;
    never maintain them by hand.

16. **Cat and mouse** — with an explicit spec or contract, split verification
    across opposing roles: `dev` writes unit tests and surfaces ambiguities
    instead of guessing; `qa` (see [Cat and Mouse](../cat-and-mouse/SKILL.md))
    tests from the contract outside with smoke checks, chained IDs, seeded
    fuzzy testing, and plain-language questions. Clarify ambiguities together,
    escalate any dispute or relaxed guarantee to the `Person`, and hold the
    frozen contract through the cycle.

17. **Security** — design against OWASP and injection before `qa` probes:
    use parameterized queries (no raw SQL/command concatenation), escape
    external queries and rendered HTML/JS, block SSRF by reading stored IDs
    instead of caller URLs, validate path IDs before storage calls, separate
    system prompts from untrusted text when calling LLMs, scope auth per
    caller role when not strictly a private BFF channel, and bound body
    sizes and timeouts (see [Security](../../../rules/security.md)).

**Anti-patterns to flag** — more than three responsibilities in one
unit; a name with no verb; a function with no clear return.

## Example

```go
// BuildOrderReceipt Reads as three sections: total, lines, result.
func BuildOrderReceipt(id string, items []Item, percent int) string {
	total := SumItemPrices(items)
	total = ApplyMemberRate(total, percent)

	lines := make([]string, 0, len(items))
	for _, it := range items {
		lines = append(lines, FormatItemLine(it))
	}

	lines = append(lines, ReportOrderState(id, total, nil))
	return strings.Join(lines, "\n")
}
```

Three names, three beats, one return — `SumItemPrices` and
`ApplyMemberRate` are providers of a calculation, `ReportOrderState`
is the script's own narration.

The boundary checks read the same way. A handler answers or fails,
and the route says what a success costs:

```go
// ShowStudentRecord Tells the story of one student.
func (a SchoolAPI) ShowStudentRecord(req transport.Request) (any, error) {
	id, err := app.ReadPathNumber(req)
	if err != nil {
		return nil, err
	}

	student, err := a.Students.SelectStudentRow(school.StudentID(id))
	if err != nil {
		return nil, err
	}

	return school.RenderStudentView(student), nil
}

{Method: "GET", Pattern: "/students/{id}", Handle: a.Guarded(http.StatusOK, a.ShowStudentRecord)},
```

No status inside the handler, no driver, no reply built by hand.
The fault carries its own answer, and one function reads it.

## Sources

Canon lives in [rules/](../../../rules/). A rule marked *(Provisional)*
Came from one practice and has not yet survived a second.

**The line** —
[Structure](../../../rules/structure.md) ·
[Naming](../../../rules/naming.md) ·
[Seams](../../../rules/seams.md) ·
[Comments](../../../rules/comments.md) ·
[Magic Numbers](../../../rules/magic-numbers.md) *(Provisional)* ·
[Emoji](../../../rules/emoji.md)

**The boundary** —
[Providers](../../../rules/providers.md) ·
[Layers](../../../rules/layers.md) *(Provisional)* ·
[Shapes](../../../rules/shapes.md) ·
[Failures](../../../rules/failures.md) *(Provisional)* ·
[Script](../../../rules/script.md) ·
[Anti-Patterns](../../../rules/anti-patterns.md)

**The project** —
[Constants](../../../rules/constants.md) ·
[Tests](../../../rules/tests.md) *(Provisional)* ·
[Cat and Mouse](../../../rules/cat-and-mouse.md) ·
[Scripts](../../../rules/scripts.md) *(Provisional)* ·
[Entrypoints](../../../rules/entrypoints.md) *(Provisional)* ·
[Vendor Integration](../../../rules/vendor-integration.md)

A worked example lives in [examples/school](../../../examples/school),
the same service in Go, TypeScript and Java, with
[the Before](../../../examples/school/BEFORE.md) reading the original.
