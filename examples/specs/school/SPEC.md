# School — the Specification

What the service does, in no language, complete enough to generate it.
[The Contract](openapi.yaml) is the same truth in machine form;
this page says it for a reader, and adds the rules a schema cannot hold.
Every rewrite in this directory answers both,
so a reader can compare shapes instead of behaviours.
[The Shape](SHAPE.md) Says how the code is arranged.

Two rewrites from an earlier spec agreed on every test and differed on
what the spec left open. Every line below closes one of those gaps.

## The Nine Routes

| Method | Path | Success | Guarded |
| --- | --- | --- | --- |
| POST | `/token` | 201 | no |
| GET | `/students` | 200 | yes |
| POST | `/students` | 201 | yes |
| GET | `/students/{id}` | 200 | yes |
| PUT | `/students/{id}` | 200 | yes |
| DELETE | `/students/{id}` | 204 | yes |
| GET | `/courses` | 200 | yes |
| POST | `/courses` | 201 | yes |
| GET | `/courses/{id}` | 200 | yes |

Every route but `/token` requires `Authorization: Bearer <token>`.
The scheme name is not case sensitive. An unnamed caller gets 401 and learns nothing else.
`POST /token` takes no body and answers a `TokenView`; anyone may mint one.

A path or a method no route holds answers route unknown, and it answers before
the guard, because there is no route to guard. `/students/` is not `/students`.

## The Order of Checks

A request meets its checks in one order, and the first to fail answers.

1. The route, then the guard: 401 comes before any 400 or 404.
2. The path, then the body, then the page.
3. The form of the record: for a student its name, then its RUT, then its age;
   for a course its code, then its name.
4. The course, then the registry, then the store.

A rewrite follows the same order, so a student nobody holds is unknown only at the store:
`PUT` of a student nobody holds with a RUT the registry denies answers RUT unregistered.

## The Wire

```json
StudentBody  { "rut": "", "name": "", "age": 0, "courseId": 0 }
StudentView  { "id": 0, "rut": "", "name": "", "age": 0, "courseId": 0 }
CourseBody   { "code": "", "name": "" }
CourseView   { "id": 0, "code": "", "name": "" }
TokenView    { "token": "" }
FailureView  { "error": "" }
```

- Every field of a body is required, and a body is one JSON object, in UTF-8, of at most
  one mebibyte. A missing field, a null, a wrong type, an unknown field, a second value
  or a body beyond that size is body is broken. The `Content-Type` of a request is ignored.
- The body never carries an identity. The path and the store own it.
- Whole numbers are 64 bit. A body number beyond that is body is broken.
- `{id}` in a path is digits only, a positive whole number; `012` is 12.
  Anything else is path is broken. A well formed number nobody holds, even one
  beyond 64 bit, is unknown, never broken. A `courseId` nobody holds, zero included,
  is course unknown; the contract's `minimum` there is documentation.
- A list route answers an array of views, empty as `[]`, never `null`.
  `GET /students?page=0&size=10` Windows the page, zero based;
  omit both for the whole set. `size` is at least one and `page` at least zero.
  One alone Windows with the other's default: `page` 0, `size` 10.
  Both are digits only: `+1`, `1e1`, ` 1`, an empty value and `0x1` are page is invalid,
  never zero. A number beyond 64 bit Windows as far as it can: an empty list.
  A repeated key takes its first value, and an unknown key is ignored.
  Three runtimes read `?page=abc` three different ways until this line existed.
- Students list ordered by name and courses by code, in binary order of the text,
  and ties break by id ascending.
- Responses are JSON with `Content-Type: application/json`, except a 204, which carries no body.
- A failure answers one `FailureView`, whose `error` is the reason its fault
  declares, never a driver message.

## The Fourteen Faults

Each one carries its status. No handler chooses a number.

| Fault | Status | Reason |
| --- | --- | --- |
| Name is empty | 400 | `name is Empty` |
| Code is empty | 400 | `code is Empty` |
| RUT is invalid | 400 | `rut Fails its Check Digit` |
| Age is too low | 400 | `age Must be 18 or more` |
| Page is invalid | 400 | `page or size is not valid` |
| Body is broken | 400 | `body is not valid JSON` |
| Path is broken | 400 | `path Holds no valid Identity` |
| Token is invalid | 401 | `token is Invalid or Expired` |
| Student unknown | 404 | `student not Found` |
| Course unknown | 404 | `course not Found` |
| Route unknown | 404 | `route not Found` |
| RUT taken | 409 | `rut is already Registered` |
| RUT unregistered | 422 | `rut is not in the Registry` |
| Registry unavailable | 503 | `registry cannot Answer now` |

A failure carrying no fault answers 500 with the reason `internal error`.
A driver error is ours, never the caller's, and its message never leaves.
The reason of age is too low spells the floor from the global constant.

## The Rules the Business will not Bend

- A student needs a name, a valid RUT, an age and an existing course.
- The age floor is a global constant, read from `examples/school/constants/school.json`.
- A name or a code of only whitespace is empty. Text is stored as it arrived, untrimmed.
- A RUT passes the modulo eleven check its digit encodes.
  Shape `^[0-9]+-[0-9kK]$`, weights two through seven right to left,
  remainder eleven means `0` and ten means `k`.
- A RUT enters in lower case: `12345-K` and `12345-k` are one RUT, the view echoes `k`,
  and the registry is asked the same way. Leading zeros are not merged.
- A RUT is unique across students, and the store proves it.
- A course needs a code and a name.
  A course without a name answers name is empty, and one without a code
  answers code is empty, before the store writes. Codes are not unique.
- Creating or rewriting a student checks the course exists first.
- A rewrite changes the student the path names, and a student nobody holds
  is unknown. A delete answers 204 once, and unknown after.
  There is no delete for a course.

## Admission, Asked of the Registry

A RUT that passes its check digit may still belong to no one.
The registry knows which RUTs are real, and admission asks it.

- Creating or rewriting a student asks the registry after the course check
  and before the store writes. The order is form, course, registry, store.
- A RUT the registry denies answers RUT unregistered.
  A registry that cannot answer answers registry unavailable.
  Neither is guessed: an unknown is never a yes.
- Registry unavailable is a contract of the port. The file registry below never
  raises it, so the tests reach it through a fake.
- Creating a student announces the enrollment once the store keeps it.
  Rewriting announces nothing.
- An announcement that fails never fails the enrollment.
  The student exists, the failure is logged, and the caller sees a success:
  it cannot act on a notice that did not leave.
- The announcement is one log line that names the student by id, as `student <id> is enrolled`,
  and never holds the RUT or the name. Its logger and format are the runtime's own.
- The registry and the announcement are two questions, and one office may
  answer both. The spec names neither vendor nor format.
- The registry is a JSON array of the RUTs that are real, read once at startup.
  An empty array and a duplicate are allowed. A file that is missing, empty, not an array,
  holds a second value, or holds a text that is not a valid RUT stops startup.

## Startup

Nothing opens before the configuration validates.

| Variable | Destination | Validation |
| --- | --- | --- |
| `APP_ENV` | Environment file | Required; `development` or `production` |
| `SCHOOL_PORT` | port | Integer 1–65535 |
| `SCHOOL_DATABASE_PATH` | databasePath | Nonempty string |
| `SCHOOL_REGISTRY_PATH` | registryPath | Nonempty string; the file must exist |
| `SCHOOL_TOKEN_LIFE_SECONDS` | tokenLifeSeconds | 1–86400 |
| `SERVER` | serverAdapter | a framework this runtime implements |
| `TOKEN_SECRET` | Secret injection | Required; no file key |

Unknown keys, nulls, wrong types and missing required values stop startup.
Global constants load separately and no variable can override them.
Defaults load first from `school.defaults.json`, then the environment file
`school.<APP_ENV>.json`, then the variables. Both files must exist.

- A variable that is set and empty is set, and invalid: never unset.
  Integers are digits only, so `+80`, ` 80` and `80.0` stop startup.
  A variable of the `SCHOOL_` namespace that is not declared stops startup;
  one outside it is ignored.
- The list of adapters a runtime implements belongs to its composition,
  and the settings loader receives it, so it names no adapter.
- A relative `registryPath` resolves from the data root, where `constants/` and
  `config/` Live. A relative `databasePath` resolves from the working directory
  and names a base: a runtime may append its own suffix to it.
- `.env` Sits beside the program that runs, in its own directory.
- A refusal exits with a nonzero code and says what broke.

## The Token

A bearer token carries a subject and a deadline, signed with the secret.
The subject is `student-registry`, and a guarded handler reads it as the caller.
Any nonempty subject in a verified token names that caller.

The format is the same in every runtime, so a token minted by one is read by another:

- Two base64url parts without padding, joined by a dot: the claims, then the signature.
- The claims are one JSON object, compact, as `{"sub":"student-registry","exp":4102444800}`,
  with `exp` in whole unix seconds. Minting sets `exp` to now plus `SCHOOL_TOKEN_LIFE_SECONDS`.
- The signature is HMAC-SHA256 over the ASCII of the first part, keyed by the UTF-8
  bytes of the secret, in base64url without padding.

With the secret `spec-secret`, this token is valid until the year 2100:

```text
eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjo0MTAyNDQ0ODAwfQ.fgl9OtJeU8f90EIkPjELn34yWKjIbn3QcYn5UFoLAyY
```

and this one, with `exp` 1, is dead:

```text
eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjoxfQ.V8VQ8Ie_fo88z4EBJ0QbtIc5ONTOqQ_-l_WLuhwz5t4
```

It dies once its deadline passes, and never before: now is truncated to whole seconds,
and a token is dead when that number is after `exp`. A tampered token, an unsigned one,
one with no subject, an unreadable one and an empty secret all answer token is invalid;
an adapter given an empty secret refuses to mint as well.

The comparison reads forward. A token is dead when `now` is after the deadline.
Reading it backwards validates only expired tokens, which is the bug
[the Before](../../school/BEFORE.md) shipped and every rewrite pins.

## What a Rewrite Must Keep

- The core names no vendor and no socket.
- Two places hold every vendor: the store and the server.
- The entity is never the DTO. Three shapes carry one record.
- A fault declares its answer beside its reason, once.
- A handler answers with a value or fails; it builds no reply.
