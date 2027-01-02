# School TypeScript — Regeneration Notes

This directory was regenerated from zero by deleting `src/` and `main.ts`
and generating every source and test file strictly from the frozen contract
and shape:

- [openapi.yaml](../../specs/school/openapi.yaml)
- [SPEC.md](../../specs/school/SPEC.md)
- [SHAPE.md](../../specs/school/SHAPE.md)
- [like-to-move-it](../../../.agents/skills/like-to-move-it/SKILL.md)

## Design Choices Held by this Regeneration

- **64-bit whole numbers**: JSON body integers, path identities, pagination
  values and SQLite `INTEGER` columns travel as exact `bigint` values
  (`better-sqlite3` `defaultSafeIntegers(true)` + drizzle `customType`),
  preserving full signed 64-bit precision without IEEE-754 rounding.
- **Explicit dependency injection**: `src/compose.ts` wires every async port
  into a single nine-route `Libretto` without importing `node:*`, SQLite,
  drizzle, express or any cloud SDK. The same `Libretto` runs through node
  `http`, express 5, web standard fetch and AWS lambda HTTP API v2.
- **Strict vendor homes**: `src/boundaries.test.ts` checks every production
  file's imports with cross-platform POSIX path normalization so `express`
  stays in `src/serving/express/express-server.ts`, `drizzle-orm` and
  `better-sqlite3` stay in `src/store/`, `node:crypto` stays in `src/tokens/`,
  and core/portable modules stay free of runtime and vendor imports.
- **Native TypeScript execution**: all code respects `erasableSyntaxOnly`,
  `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, and
  `exactOptionalPropertyTypes`, running directly under node 24+ and
  passing `tsc --project tsconfig.json` with zero errors.
