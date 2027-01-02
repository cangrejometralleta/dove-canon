# School — TypeScript

The school service in TypeScript, regenerated from zero against
[the Contract](../../specs/school/openapi.yaml),
[the Specification](../../specs/school/SPEC.md) and
[the Shape](../../specs/school/SHAPE.md).

It runs directly on node 24+ (native type stripping, `erasableSyntaxOnly: true`),
with zero build step for runtime execution.

## Layout

| Path | Responsibility |
| --- | --- |
| `main.ts` | Composition root for container and socket runtimes (`stdlib`, `express`) |
| `src/compose.ts` | Pure explicit dependency injection (`composeSchool`) with zero node or vendor imports |
| `src/transport/` | Shared request, response, route and server shapes; imports nothing |
| `src/wire/` | Wire DTOs (`StudentBody`, `StudentView`, `CourseBody`, `CourseView`, `TokenView`, `FailureView`); imports nothing |
| `src/faults/` | Controlled failures carrying a `Kind` and reason; imports nothing |
| `src/codec/` | Strict UTF-8, 64-bit `bigint`, no-duplicate-key JSON reader and compact writer; imports nothing |
| `src/school/` | Core business models, branded types, RUT modulo-11 check and business faults; imports only `faults` |
| `src/app/` | Consumer-declared async ports, service orchestration, single status table, validation and caller guard |
| `src/handler/` | Nine-route `Libretto`, three-beat handlers and explicit wire <-> business crossings |
| `src/campus/` | One office fulfilling both `RutRegistry` and `EnrollmentNotifier` |
| `src/tokens/` | Standard-library HMAC-SHA256 bearer tokens (`node:crypto` only) |
| `src/store/` | Drizzle ORM storage models (`models.ts`) isolated from repository queries (`school-store.ts`) |
| `src/serving/` | Pure `dispatch.ts` plus adapters for node `stdlib`, express 5, web standard fetch and AWS lambda HTTP API v2 |
| `src/settings/` | Strict startup constants and configuration loader; names no concrete adapter |

## Verify and Run

Check types and run the full test suite:

```sh
./build.sh
```

Or run each gate directly:

```sh
./node_modules/.bin/tsc --project tsconfig.json
node --test 'src/**/*.test.ts'
```

Start the service locally (`stdlib` is the default adapter; pass `express` to switch):

```sh
cp ../.env.example .env
./run.sh
./run.sh express
```
