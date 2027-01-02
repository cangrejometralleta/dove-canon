---
name: cat-and-mouse
description: "Run opposing dev and qa verification against an explicit Spec or OpenAPI contract: black-box smoke checks, chained endpoint flows, seeded fuzzy testing, plain-language questions on ambiguities, and verified closure from outside. Use when the user says ‘let's play cat and mouse’ or ‘juguemos al gato y al ratón’, or asks for contract QA or fuzzing."
---

# Cat and Mouse

Named for the opposing tension in [Cat and Mouse](../../../rules/cat-and-mouse.md).
One role builds to the contract; the other tries to break it from outside.

The Canon lives in [Cat and Mouse](../../../rules/cat-and-mouse.md)
and [Tests](../../../rules/tests.md).
The coding checklist lives in [Like to Move It](../like-to-move-it/SKILL.md).

## When it Runs

- The user says `let's play cat and mouse` or `juguemos al gato y al ratón`.
- The user asks to test an API or service against its spec (`qa`, `openapi.yaml`).
- A requirement or contract enters a build cycle under opposing `dev` and `qa` roles.
- The user asks for black-box smoke checks or fuzzy testing against live or local routes.
- A confirmed defect needs verified closure from the outside after `dev` fixes it.

## QA Workflow (Challenger)

Work strictly from the declared spec (`openapi.yaml`, schemas, status codes)
without trusting internal mocks or code assumptions.

1. **Auth and surface** — verify public routes answer without credentials,
   and protected routes reject missing or invalid tokens with the declared `Error` shape.
2. **Schemas, defaults, and rejections** — check `required` fields, enums,
   regex patterns, omitted query defaults, and explicit `400` / `404` / `409` boundaries.
3. **Chained lifecycle** — pass real IDs produced by one endpoint into the next
   (async search creation → idempotent replay vs `409` conflict → worker completion →
   results → downstream `GET /{id}` / `stock` / `checkout`).
   Test partial-failure paths too: a partial list must not leave returned IDs unreadable.
4. **Seeded fuzzy testing** — run reproducible (`seed`) contract fuzzing across:
   - malformed JSON (empty, truncated, `null`, wrong root type, trailing tokens);
   - strict schema bounds (`additionalProperties: false`, `minItems - 1`, `maxItems + 1`,
     out-of-range integers, floats for ints, blank or oversized headers);
   - regex metacharacters (`( ) / \ . * + ? ^ $ [ ] { } |`), Unicode, emoji,
     long strings, injection-like payloads, and unusual path segments;
   - seeded random mutations across body, query, and webhook routes.
   **Invariant** — no malformed or out-of-range input may trigger a `5xx`
   or break the declared `Error` envelope.
5. **Security and OWASP checks** — go beyond `5xx` fuzzing with safe checks for silent risks:
   - auth surface and object scoping (missing/malformed tokens, shared-token BOLA/IDOR risk,
     admin routes sharing caller tokens, constant-time/header quirks);
   - injection reflection & headers (`Content-Type`, `X-Content-Type-Options`, CORS, unescaped
     HTML/script reflection, SQL/regex/path errors leaked in responses);
   - SSRF & abuse bounds (caller URL fields refused, oversized bodies bounded, webhook HMAC edge cases);
   - prompt injection probes when endpoints pass untrusted text to an LLM.
6. **Production safety** — against live environments, never place real orders,
   trigger real payments, or mutate external third-party state; test rejection
   edges (`400`, `401`, `409`) instead of destructive writes.

## Dev Pairing (Builder)

When QA surfaces a failure or ambiguity, `dev` fixes the root without relaxing guarantees:

- **Do not tie item snapshots to full-query caching** — when partial source
  failures are valid, skip caching the incomplete list while still indexing
  found individual items so read-by-ID endpoints stay consistent.
- **Use native provider queries before double-filtering** — check whether the
  external endpoint natively supports `startsWith`, anchored regex (`^`), or
  ranking; escape metacharacters and map "no matches" (`404`) to an empty slice.
- **Unit test the exact regression** — prove the fix in code with tests named
  after the use case, then redeploy or rebuild before returning to QA.

## Questions and Closure

- Escalate ambiguities or guarantee trade-offs to the `Person` in plain language
  before editing the contract.
- A confirmed defect stays open until `dev` deploys the fix and `qa` re-runs
  the failing check plus fuzzy suite from outside and observes all cases pass.

## What it Returns

Keep the report factual and tied to the contract:

```text
✅ **QA Summary** — 31/31 contract checks and 80/80 seeded fuzz cases passed (seed=...).

- **Confirmed Defects** — route, observed vs declared behavior (or "none").
- **Open Questions** — plain-language contract ambiguities for `Person` (if any).
```

## Bounds

- Never report a check as passing without running it against the live or built target.
- Never leak tokens or credentials read from secret stores in logs or reports.
- Never mutate the active contract alone; clarify ambiguities with `Person`.
- Never execute real third-party purchases or destructive mutations during live QA.
