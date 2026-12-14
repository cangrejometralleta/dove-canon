# School TypeScript — Regeneration Notes

This directory was Regenerated from zero by Deleting `src/` and `main.ts`
and Generating every Source and Test file strictly from the frozen Contract
and Shape:

- [openapi.yaml](../../specs/school/openapi.yaml)
- [SPEC.md](../../specs/school/SPEC.md)
- [SHAPE.md](../../specs/school/SHAPE.md)
- [like-to-move-it](../../../.agents/skills/like-to-move-it/SKILL.md)

## Design Choices Held by this Regeneration

- **64-bit Whole Numbers**: JSON Body Integers, Path Identities, Pagination
  Values and SQLite `INTEGER` Columns travel as exact `bigint` values
  (`better-sqlite3` `defaultSafeIntegers(true)` + Drizzle `customType`),
  preserving full signed 64-bit precision without IEEE-754 rounding.
- **Explicit Dependency Injection**: `src/compose.ts` wires every Async Port
  into a single nine-route `Libretto` without importing `node:*`, SQLite,
  Drizzle, Express or any Cloud SDK. The same `Libretto` runs through Node
  `http`, Express 5, Web Standard Fetch and AWS Lambda HTTP API v2.
- **Strict Vendor Homes**: `src/boundaries.test.ts` checks every production
  file's imports with cross-platform POSIX path normalization so `express`
  stays in `src/serving/express/express-server.ts`, `drizzle-orm` and
  `better-sqlite3` stay in `src/store/`, `node:crypto` stays in `src/tokens/`,
  and core/portable modules stay free of runtime and vendor imports.
- **Native TypeScript Execution**: All code respects `erasableSyntaxOnly`,
  `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, and
  `exactOptionalPropertyTypes`, running directly under Node 24+ and
  passing `tsc --project tsconfig.json` with zero errors.
