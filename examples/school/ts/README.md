# School — TypeScript

The School Service in TypeScript, Regenerated from zero against
[the Contract](../../specs/school/openapi.yaml),
[the Specification](../../specs/school/SPEC.md) and
[the Shape](../../specs/school/SHAPE.md).

It Runs directly on Node 24+ (native Type Stripping, `erasableSyntaxOnly: true`),
with zero Build Step for Runtime execution.

## Layout

| Path | Responsibility |
| --- | --- |
| `main.ts` | Composition Root for Container and Socket Runtimes (`stdlib`, `express`) |
| `src/compose.ts` | Pure Explicit Dependency Injection (`composeSchool`) with zero Node or Vendor Imports |
| `src/transport/` | Shared Request, Response, Route and Server Shapes; imports nothing |
| `src/wire/` | Wire DTOs (`StudentBody`, `StudentView`, `CourseBody`, `CourseView`, `TokenView`, `FailureView`); imports nothing |
| `src/faults/` | Controlled Failures carrying a `Kind` and Reason; imports nothing |
| `src/codec/` | Strict UTF-8, 64-bit `bigint`, no-duplicate-key JSON Reader and Compact Writer; imports nothing |
| `src/school/` | Core Business Models, Branded Types, RUT Modulo-11 Check and Business Faults; imports only `faults` |
| `src/app/` | Consumer-Declared Async Ports, Service Orchestration, Single Status Table, Validation and Caller Guard |
| `src/handler/` | Nine-Route `Libretto`, Three-Beat Handlers and explicit Wire <-> Business Crossings |
| `src/campus/` | One Office fulfilling both `RutRegistry` and `EnrollmentNotifier` |
| `src/tokens/` | Standard-Library HMAC-SHA256 Bearer Tokens (`node:crypto` only) |
| `src/store/` | Drizzle ORM Storage Models (`models.ts`) isolated from Repository Queries (`school-store.ts`) |
| `src/serving/` | Pure `dispatch.ts` plus Adapters for Node `stdlib`, Express 5, Web Standard Fetch and AWS Lambda HTTP API v2 |
| `src/settings/` | Strict Startup Constants and Configuration Loader; names no Concrete Adapter |

## Verify and Run

Check Types and run the full Test Suite:

```sh
./build.sh
```

Or run each Gate directly:

```sh
./node_modules/.bin/tsc --project tsconfig.json
node --test 'src/**/*.test.ts'
```

Start the Service locally (`stdlib` is the default Adapter; pass `express` to switch):

```sh
cp ../.env.example .env
./run.sh
./run.sh express
```
