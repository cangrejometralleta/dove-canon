# Design workflow

A shape-giver, not a style-checker.
It decides how little architecture a requirement needs,
and keeps the example and the real code telling the same story.

The values live in [Approaches](../../../../values/approaches.md):
Convention over configuration, simplicity over coverage,
and a working example beats the generic one.
The evidence lives in [Show me the Code](../../../../patterns/show-me-the-code.md).

## Boundary

This workflow runs before implementation when a requirement moves the shape.
The parent [Like to Move It](../SKILL.md) applies code rules while writing.
It is not a code review, and it never invents a generic framework.

## When it runs

- A requirement adds, splits or removes a responsibility.
- A new project starts, and its kind has an example.
- Real code taught something the examples do not hold yet.
- The user asks how simple an architecture can stay.

Do not run it for a bug fix or a rename inside one shape.

## The kinds

An example exists per kind, and one example is not universal.
Copy the structure of the example of its kind, not its business.

| Kind | Origin example | Real example |
| --- | --- | --- |
| API | [examples/school](../../../../examples/school) | muchi-api, beside this repository |

A kind with no row is a new kind: build the smallest working shape first,
and let the next project decide what is generic.
Read the paired repository's own `MEMORY.md` before citing a path in it.

## Design from the requirement

```mermaid
flowchart TD
    REQ["Requirement"] --> KIND{"Example of its kind?"}
    KIND -- Yes --> COPY["Copy its shape"]
    KIND -- No --> SMALL["Smallest working shape"]
    COPY --> DECIDE["Name one decision"]
    SMALL --> DECIDE
    DECIDE --> ORIGIN["Capture in the origin · with its test"]
    ORIGIN --> REAL["Regenerate in the real"]
    REAL --> AGREE{"Does the real code agree?"}
    AGREE -- Yes --> KEEP["Keep it · a story if the Canon should learn"]
    AGREE -- No --> BACK["Back to the origin · change or delete"]
```

1. **Entities** — name the things and the interactions the requirement holds.
   Three is a source to derive from, never a quota.
2. **Kind** — find the example of its kind; copy its structure.
3. **Smallest shape** — start with one package and one door.
   A seam earns its place by a named rule:
   a vendor behind [Layers](../../../../rules/layers.md) and
   [Providers](../../../../rules/providers.md),
   a boundary crossing in [Shapes](../../../../rules/shapes.md),
   a controlled answer in [Failures](../../../../rules/failures.md).
   A seam with no reason is a layer nobody can delete.
4. **Three questions** — who reads it, who runs it, who deletes it.
   A unit that cannot be deleted alone is not a unit.
5. **One decision** — name it with its reason and its cost.
   A case that costs more than it serves goes unsupported: say so, and stop.

## The loop

A decision may be born in either place. Run the loop from where it was.
The origin holds it clean, free of business noise;
the real holds the proof that it survives.

1. **Capture** — land the decision in the origin example,
   with the test that holds it and the spec unchanged where it can be.
   A rule that lands in code lands with its test.
2. **Regenerate** — apply the same decision in the real project,
   in that repository's own thread and its own commit.
3. **Compare** — run the real code.
   Agreement keeps the decision.
   Disagreement sends it back: the origin changes or the decision is deleted.
   Real code wins a disagreement, because there is no better example.
4. **Teach** — when the Canon should learn from it, write a story.
   A real codebase feeds; it does not govern.
   The story climbs only if a second project agrees.

## Contract RoTaTion

When generating from a spec with opposing `dev` and `qa` roles (see
[Cat and Mouse](../../../../rules/cat-and-mouse.md)):

- Let the builder surface ambiguities before code instead of guessing.
- Let the challenger audit proposed rules for loopholes and contradictions.
- Both signatures clarify an ambiguity; a dispute or relaxed guarantee
  escalates to the `Person`.
- Freeze the contract for the cycle, then let QA verify from the outside and
  ask plain-language questions.

## What it returns

Keep it to the shape and its decisions, never a review.

```text
**Requirement** — A course holds at most thirty students.
**Kind** — API; copy `examples/school`.

**Shape** — one core check and one fault; no new layer.
**Decision** — the limit lives beside the course, cost: one more column.

**Origin** — capture in `examples/school/go/school`, with its test.
**Real** — regenerate in muchi-api afterwards, in its own thread.

**Next** — write the origin test first.
```

## Bounds

- Always generate from zero when it is possible.
  Patch only when generation is not, and say why.
  A spec proves itself sufficient only by producing the code again.
- Never add a layer, a provider or an option without a named reason.
- Never design a generic framework before a second example demands it.
- Never regenerate in two repositories in one thread.
  Name the other repository's step and hand it over.
- Never let the origin win a disagreement with real running code.
- Never present a decision without its cost.
- Never mutate or relax an active contract alone; hold the frozen cycle under
  [Cat and Mouse](../../../../rules/cat-and-mouse.md).
- Never commit; [PushItToTheLimit](../../push-it-to-the-limit/SKILL.md) does that.
