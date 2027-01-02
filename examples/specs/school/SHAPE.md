# School — the Shape

How the code is arranged, in no language.
[The Contract](openapi.yaml) and [The Specification](SPEC.md) say what the service does;
this page says how little architecture it needs, and why.
A rewrite generated from these must keep the behaviour and the shape.

Every line here names the rule that earns it.
A seam with no rule is a layer nobody can delete.

## The Door

A handler orchestrates: it decodes, calls one service method, and answers
with a value or fails. It reaches no provider, no store and no vendor.
[Layers](../../../rules/layers.md) · [Structure](../../../rules/structure.md)

## The Service

The service joins providers. Each use case is one verb the service owns,
and its body reads as the order the spec names:
Form, course, registry, store.

A provider is an interface its consumer declares, named for one object
and one action. A port is named for the need, never the vendor.
[Providers](../../../rules/providers.md)

| Port | Object and action | Fulfilled by |
| --- | --- | --- |
| `StudentStore` | Student, select · insert · update · delete | `store` |
| `CourseStore` | Course, select · insert | `store` |
| `TokenIssuer` | Token, issue · verify | `tokens` |
| `RutRegistry` | Rut, confirm | `campus` |
| `EnrollmentNotifier` | Enrollment, announce | `campus` |

One adapter may fill several ports. The composition root casts it once
and hands the same object to each port it fills.
The service never learns that two questions have one answerer.

## Explicit Dependency Injection

Every layer receives its dependencies from outside, through its constructor
or parameters: no global singleton, no service locator and no hidden container.
That is what keeps the core testable with fakes and portable across clouds.
[Providers](../../../rules/providers.md) · [Layers](../../../rules/layers.md)

- `compose` Holds the pure composition: it takes every port and returns the
  `Libretto`, importing no cloud SDK, no ORM, no filesystem and no socket.
- Each runtime entrypoint (`main` for a container server, or a serverless
  entrypoint for web fetch or AWS lambda) builds its concrete adapters,
  Injects them into `compose`, and mounts the `Libretto`.
- Swapping a store, a registry, a notifier or a cloud runtime edits only its
  adapter and the composition root.

## The Failure that Stays Inside

Two providers fail in two ways, and the spec tells them apart.

- The registry failing is a controlled fault: the caller can retry,
  so the answer carries it. Registry unavailable, never a guess.
- The notifier failing is kept inside the answer: the caller cannot act on
  a notice that did not leave, so the service logs it and succeeds.

[Failures](../../../rules/failures.md)

## The Vendors

Every vendor lives in one package, and the core imports none.
The compiler holds the boundary: `go list -deps ./school` names no vendor,
no socket and no wire package.
[Layers](../../../rules/layers.md) · [Vendor Integration](../../../rules/vendor-integration.md)

```text
school     the Core: business Truth, no Provider, no Vendor
app        the Service, its Ports, the Crossing and Validation
handler    the Door: Routes and Handler methods
compose    pure Dependency Injection: Wires Ports into a Libretto, zero Vendors
transport  Request, Response and Route: the Shapes the Door and the Adapters Share; imports nothing
wire       the Contract: every Shape a Client Sends or Receives
faults     controlled Failures, each Carrying its Kind
store      the only Package that Imports an ORM; Storage Models Live apart from Queries
campus     the Registry and the Notifier, one Office Filling both Ports
tokens     the Token Adapter, standard Library only
serving    pure Dispatch plus one Adapter per Framework or Cloud Runtime (Socket, Web Fetch, Lambda)
settings   the strict JSON Loader, Validated at Startup
main       Casts the concrete Players, Injects them into compose, and Picks an Adapter
```

## Other Languages

A language that is not Go keeps the same shape, and answers these questions its own way.

- JSON is a vendor where the standard library has none. It lives in one package, `codec`,
  the only one that imports the library; the core, the token and the door read plain values.
- The compiler holds the boundary where it can. Where one module cannot, a test reads the
  imports of each package and fails when the core names a vendor; it says which vendor may
  live where, and the build file is part of the check.
- A driver the runtime finds without an import, as H2 behind Hibernate or JDBC does, still lives in the store.
- Every runtime keeps an ORM isolated inside `store` (GORM in Go, drizzle in TypeScript, Hibernate / Jakarta persistence in Java). Annotations such as `@Entity` live only on storage models inside `store`, never on business models in `school`.
- A store receives its ORM session or database handle by constructor injection, beside a static factory that opens the local store for startup.
- A port is named for one object, and its actions are that object's: the token issuer
  Mints and reads.
- The door splits reading: `serving` reads bytes, method, path and headers, and `app`
  Reads them into typed values.
- A store port answers absence however its language does, and the service raises unknown.
  The store alone raises RUT taken, because only it proves it.
- A test name is the story, in the language's own case.
- The format gate is the language's own formatter; where none ships, the gate checks what
  it can and says so.
- A build names the toolchain it needs, and a missing one stops it with the fix.

## The Three Shapes

One student travels as a wire shape, a business shape and a storage shape.
The entity is never the DTO, and the storage/ORM model lives apart from both
the domain and the repository queries (`wire`, `school`, `store/models`).
[Shapes](../../../rules/shapes.md)

## The Answer

A fault carries a kind, not a number. One table in `app` turns a kind
into a status, so the core stays free of `net/http`.
A failure with no fault answers five hundred: it is ours.

## The Tests

A unit test is a use case. Its name tells the story the spec tells,
and a spec line with no test that pins it is a wish.
[Tests](../../../rules/tests.md)

- The core tests its rules, with no port: form, age, RUT.
- The service tests each use case through fakes of its ports.
  No database, no network, no port number: the providers allow it.
  This is where admission is proven, step by step and in order.
- The door tests that each fault reaches the edge whole, with the status
  its kind maps to. The number is spelled in the table, never read from
  the fault under test, so a declaration that drifts fails here.
- An adapter tests its own contract: what it refuses to open, what it holds.

| The spec says | The test that pins it |
| --- | --- |
| A course needs a code and a name | `school`: `TestCheckCourseRecordGuardsEachRule`, `app`: `TestCreateCourseRefusesACourseWithoutCodeOrName`, `handler`: `TestEachFaultReachesTheEdgeWhole` |
| Name, age and RUT rules | `school`: `TestCheckStudentRecordGuardsEachRule`, `TestRutLooksValid*` |
| The order is form, course, registry, store | `app`: `TestTheRegistryIsAskedAfterTheFormAndTheCourse` |
| The registry denies | `app`: `TestEnrollStudentRefusesWhatTheRegistryDenies` |
| An unknown is never a yes | `app`: `TestEnrollStudentNeverTreatsAnUnknownAsAYes` |
| Enrolling announces once the store keeps | `app`: `TestEnrollStudentAnnouncesOnceTheStoreKeeps` |
| A failed notice never fails the enrolment | `app`: `TestEnrollStudentKeepsAFailedNoticeInsideTheAnswer`, `handler`: `TestEnrolmentSurvivesAFailedAnnouncement` |
| A rewrite asks and announces nothing | `app`: `TestSaveStudentAsksTheRegistryAndAnnouncesNothing` |
| Reading, listing and dropping go through the ports | `app`: `TestReadStudent*`, `TestListStudents*`, `TestDeleteStudent*`, `TestCreateCourse*`, `TestReadCourse*` |
| Each of the nine routes answers its success status | `handler`: `TestEachRouteAnswersWithItsDeclaredStatus` |
| A request is checked in form: path, body, page | `app`: `TestReadPathNumberWantsAPositiveWholeNumber`, `TestReadJSONBodyRefusesAnythingButOneWholeObject`, `TestReadPageRequest*` |
| Every framework and cloud adapter answers the same way | `serving`: `adaptertest.CheckAdapterAnswersTheSameWay` (Go: stdlib, chi, gin); `adapter-contract.test.ts` (TS: stdlib, express, fetch, lambda); `AdapterContractTest` (Java: stdlib, spring, lambda) |
| Explicit DI runs the same libretto across cloud entrypoints | `compose`: `explicitDependencyInjectionRunsTheSameLibrettoThroughWebFetchAndLambda` (TS); `ComposeTest` (Java: stdlib/lambda through `Compose`) |
| Portable composition and cloud adapters import no runtime or vendor | `boundaries`: `portableCompositionAndCloudAdaptersImportNoNodeOrVendor` (TS); `BoundariesTest` (Java: `Compose`, `Reading`, `LambdaHandler` import no spring, servlet, HttpServer, Hibernate or AWS SDK) |
| The store proves the RUT is unique | `store`: `TestInsertStudentRowRefusesADuplicateRut` |
| Each fault answers its status | `handler`: `TestEachFaultReachesTheEdgeWhole`, `app`: `TestReadFaultStatus*` |
| Every route but the token needs a caller | `handler`: `TestEveryRouteButTheTokenRefusesAnUnnamedCaller` |
| A token dies once, never before | `tokens`: `TestAccessTokenDiesOnlyAfterItsDeadline` |
| Startup refuses what it cannot trust | `settings`: `TestConfigRejectsInvalidInputs`, `campus`: `TestOpenOfficeStopsOnWhatItCannotTrust` |

A regeneration passes when `build.sh` passes: the tests are the spec, run.

## Regenerate, never Patch

The spec and this shape are the source. The code is what they produce.

1. Change the spec or the shape first, with the rule that earns the change.
2. Delete the generated code, and generate it again from both.
3. Run `build.sh`: it refuses what does not pass.
   Each line of the spec has a test that pins it.
4. Compare with the real code. When muchi API disagrees, the real code wins,
   and the shape changes before school does.
5. Keep [the Before](../../school/BEFORE.md) as it is. It is history, not spec.

Go, Java and TypeScript are regenerated from these,
and answer the same requests the same way.
