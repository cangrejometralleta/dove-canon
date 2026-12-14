# School — Java

The same [Contract](../../specs/school/openapi.yaml) and [Specification](../../specs/school/SPEC.md) as Go and TypeScript,
Generated from them and [the Shape](../../specs/school/SHAPE.md),
in the Language [the Before](../BEFORE.md) was Written in.

```bash
cp ../.env.example .env          # once
./build.sh                       # Toolchain, Lint and Tests, then the Jar
./run.sh [stdlib|spring]         # the Service
```

JDK 21 or newer, standalone Hibernate ORM over H2, HMAC from `javax.crypto`.
Read [the Before](../BEFORE.md) first, then this. Same author, same domain,
and every Difference Earned a Rule.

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

Not one Annotation Reaches `school/`.
No `@Entity`, no `@Autowired`, no `@RestController`.
Hibernate `@Entity` storage models (`StudentRow`, `CourseRow`) and their `RowCrossings` live strictly inside `store/`,
while `school/` compiles against `java.util.*` and `Fault`, and nothing else;
[BoundariesTest](src/test/java/com/example/BoundariesTest.java) Reads every Import and `pom.xml` to Prove it.

## What the Before did differently

| The Before | Here |
| --- | --- |
| `@RequestBody @Valid Student` Binds the Entity | `wire.StudentBody` Crosses into `school.Student`, then `store.StudentRow` |
| `@Entity` on the Domain Model + Spring Data JPA | Standalone Hibernate ORM in `store/` with separated Storage Models and explicit `SessionFactory` DI |
| `@ResponseStatus` on four Exception Classes | `Fault` Carries a Kind; one Table in `app` Turns it into a Status |
| `@RestController` per Resource | one `Libretto`, Read by `serving` for `stdlib`, `spring` and `lambda` |
| `util/` Holds JWT, RUT and IP | `tokens/`, `school/`, `app/` |
| `@Autowired` Fields | Explicit Constructor DI, Wired in `Compose` and Cast in `Main` |
| Spring Boot Owns `main` | Spring is one isolated Server Adapter, Picked at Startup |

The `@ResponseStatus` idea Survived the rewrite; only its shape Changed.
It was already Right, and [faults](src/main/java/com/example/faults/Fault.java) is its Descendant.

## Notes a Reader will Want

- `Compose.composeSchool(...)` Takes every Port explicitly and Returns a portable `Libretto` with zero vendor, ORM, filesystem or cloud imports. [ComposeTest](src/test/java/com/example/ComposeTest.java) Runs the same `Libretto` across `StdlibServer` and `LambdaHandler` with in-memory fakes.
- `SERVER=stdlib` or `SERVER=spring` Selects the Container Server, and `serving.lambda.LambdaHandler` Adapts the same `Libretto` for AWS Lambda HTTP API v2 without an AWS SDK. All three Pass one [Contract Test](src/test/java/com/example/serving/AdapterContractTest.java).
- Global constants and deployment config Come from `../constants` and `../config`, the same files Go and TypeScript Read. The minimum Age Reaches the Core as `SchoolRules`, Cast in `Main`.
- `databasePath` Names a Base; H2 Appends `.mv.db` to it behind Hibernate's `SessionFactory`.
- The JDK Ships no Formatter, so `-Xlint:all,-processing,-serial -Werror` is the Format Gate.
- `useIncrementalCompilation` is Off. Maven's incremental compiler Emits stale records under a newer JDK, and a stale record Fails oddly.
- The Build Wants a JDK; a JRE Reports "No compiler is provided". `build.sh` Says which, and how to Point `JAVA_HOME` at one.
