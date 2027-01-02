# School — Java

The same [Contract](../../specs/school/openapi.yaml) and [Specification](../../specs/school/SPEC.md) as Go and TypeScript,
generated from them and [the Shape](../../specs/school/SHAPE.md),
in the language [the Before](../BEFORE.md) was written in.

```bash
cp ../.env.example .env          # once
./build.sh                       # Toolchain, Lint and Tests, then the Jar
./run.sh [stdlib|spring]         # the Service
```

JDK 21 or newer, standalone Hibernate ORM over H2, HMAC from `javax.crypto`.
Read [the Before](../BEFORE.md) first, then this. Same author, same domain,
and every difference earned a rule.

## The Shape

```text
Main.java        Casts the concrete Players, Injects them into Compose, and Picks a Server
Compose.java     Pure explicit Dependency Injection: Wires Ports into a Libretto, zero Vendors
transport/       Request, Response, Route, Libretto, Server; Imports only java.*
wire/            the Contract: every Shape a Client Sends or Receives
faults/          the controlled Failures, each Carrying its Kind
codec/           THE ONLY PACKAGE THAT IMPORTS JACKSON; Plain Values out
school/          the Core: domain, Rut, Rules and Errors. Zero @Entity, zero Spring, zero Hibernate
app/             the Service, its Ports, Validation, Telling, Answers and the Status Table
handler/         the Door: the 9-route Libretto, three-beat Scripts and Crossings
campus/          the Registry and the Notifier, one Office Filling both Ports
tokens/          the Token Adapter, javax.crypto only
store/           THE ONLY PACKAGE THAT IMPORTS HIBERNATE OR JAKARTA PERSISTENCE; Storage Models Live apart from Queries
serving/         Reading and Reply, Shared by every Framework and Cloud Adapter
serving/stdlib/  the JDK's own HttpServer
serving/spring/  THE ONLY PACKAGE THAT IMPORTS SPRING AND JAKARTA SERVLET
serving/lambda/  AWS Lambda HTTP API v2 Adapter in pure Java records, zero AWS SDK
settings/        the strict JSON Loader and the validated SchoolConfig
```

Not one annotation reaches `school/`.
No `@Entity`, no `@Autowired`, no `@RestController`.
Hibernate `@Entity` storage models (`StudentRow`, `CourseRow`) and their `RowCrossings` live strictly inside `store/`,
while `school/` compiles against `java.util.*` and `Fault`, and nothing else;
[BoundariesTest](src/test/java/com/example/BoundariesTest.java) Reads every import and `pom.xml` to prove it.

## What the Before did differently

| The before | Here |
| --- | --- |
| `@RequestBody @Valid Student` binds the entity | `wire.StudentBody` crosses into `school.Student`, then `store.StudentRow` |
| `@Entity` on the domain model + spring data JPA | Standalone Hibernate ORM in `store/` with separated storage models and explicit `SessionFactory` DI |
| `@ResponseStatus` on four exception classes | `Fault` carries a kind; one table in `app` turns it into a status |
| `@RestController` per resource | one `Libretto`, read by `serving` for `stdlib`, `spring` and `lambda` |
| `util/` holds JWT, RUT and IP | `tokens/`, `school/`, `app/` |
| `@Autowired` fields | Explicit constructor DI, wired in `Compose` and cast in `Main` |
| Spring boot owns `main` | Spring is one isolated server adapter, picked at startup |

The `@ResponseStatus` idea survived the rewrite; only its shape changed.
It was already right, and [faults](src/main/java/com/example/faults/Fault.java) is its descendant.

## Notes a Reader will Want

- `Compose.composeSchool(...)` Takes every port explicitly and returns a portable `Libretto` with zero vendor, ORM, filesystem or cloud imports. [ComposeTest](src/test/java/com/example/ComposeTest.java) runs the same `Libretto` across `StdlibServer` and `LambdaHandler` with in-memory fakes.
- `SERVER=stdlib` or `SERVER=spring` selects the container server, and `serving.lambda.LambdaHandler` adapts the same `Libretto` for AWS lambda HTTP API v2 without an AWS SDK. All three pass one [Contract Test](src/test/java/com/example/serving/AdapterContractTest.java).
- Global constants and deployment config come from `../constants` and `../config`, the same files Go and TypeScript read. The minimum age reaches the core as `SchoolRules`, cast in `Main`.
- `databasePath` Names a base; H2 appends `.mv.db` to it behind Hibernate's `SessionFactory`.
- The JDK ships no formatter, so `-Xlint:all,-processing,-serial -Werror` is the format gate.
- `useIncrementalCompilation` is off. Maven's incremental compiler emits stale records under a newer JDK, and a stale record fails oddly.
- The build wants a JDK; a JRE reports "No compiler is provided". `build.sh` says which, and how to point `JAVA_HOME` at one.
