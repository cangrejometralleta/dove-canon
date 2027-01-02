# The Before

> ⚠️ every snippet on this page is the counter-example.
> None of it follows the rules, and none of it should be copied.
> The Canon is [Go](go), [TypeScript](ts) and [Java](java);
> this is what they rewrote.

The original technical test, spring boot, March 2020.
Same domain as the rest of `examples/school`:
Students, courses, a chilean RUT and a token.

The code lived here for a while and has been removed; it did its work.
The whole source stays at [cangrejometralleta/spring-test](https://github.com/cangrejometralleta/spring-test)
at `fb38252`, unedited. An edit would cost the only thing it offers,
which is being real.

What remains is the reading, because the reading is the part that teaches.

## What was already Right

The rules did not arrive from outside. Three of them were already here.

**A failure carries its own answer.**
The status sits on the exception class, so no controller ever chooses one.

```java
@ResponseStatus(code = HttpStatus.NOT_FOUND)
public class StudentNotFoundException extends Exception {

  public StudentNotFoundException(Long studentId) {
    super("The student with id: '" + studentId + "' was not found");
  }
}
```

[faults](go/faults/faults.go) is this idea, rewritten.
Four exception classes, one per business case: a failure named, never numbered.

**A controller delegates in one line.**
Every method hands the work to a service and returns.
[Script](../../rules/script.md) Names what this code already did.

## What the Rules came to Fix

Each seam earned a rule. The rule is the link.

### The Entity was the DTO

```java
@PostMapping("/")
public Student create(@RequestBody @Valid Student student)
```

The JPA entity binds straight to the wire, so a client can send an `id`.
The annotation saved four lines and spent the boundary — [Shapes](../../rules/shapes.md).

### A Package that Named no Action

`util/` Held JWT signing, RUT arithmetic and remote address reading.
Three concerns behind a word with no verb — [Naming](../../rules/naming.md).
They became `tokens/`, `school/` and `app/`.

### A Name Counted by Position

```java
public static String verificationDigit(String rut) {
  int M = 0, S = 1, T = Integer.parseInt(rut);
  for (; T != 0; T = (int) Math.floor(T /= 10))
    S = (S + T % 10 * (9 - M++ % 6)) % 11;
  return (S > 0) ? String.valueOf(S - 1) : "k";
}
```

`M`, `S` and `T` count; they never explain — [Naming](../../rules/naming.md)
and [Magic Numbers](../../rules/magic-numbers.md). The rewrite named the parts:
`CheckDigitFor`, `RutWeights`, `NameCheckRemainder`.

### A Comment that Said the Signature back

```java
/**
 * 
 * @return
 */
public Iterable<Student> findAll() {
```

An empty `@param` and an empty `@return` survive their own deletion —
[Comments](../../rules/comments.md).

### A Secret with a Fallback, Committed

`application.properties` Carried a default password, and `JwtUtil` carried
a default signing key. A deployment value and a secret shared one file —
[Constants](../../rules/constants.md).

### A Validation Overwritten two Lines later

```java
Course course = getCourse(student.getCourse().getId());
updateStudent.setCourse(course);

updateStudent.setAge(student.getAge());
updateStudent.setCourse(student.getCourse());
```

The validated course goes in, then the unvalidated one from the request
body replaces it. The check on `update` bought nothing —
[Structure](../../rules/structure.md).

## The Bug the Rewrite Pinned

`JwtUtil.tokenIsValid` Reads:

```java
return remoteAddress.equals(subject) && Instant.now().compareTo(expiration) > 0;
```

`now > expiration` Means *already Expired*.
The token validates only after it dies, and never before.

A comparison reading backwards survives every review that only reads it.
All three rewrites pin it with a test that moves a clock:
[Go](go/tokens/token_hmac_test.go),
[TypeScript](ts/src/school.test.ts),
[Java](java/src/test/java/com/example/tokens/AccessTokensTest.java).

That is the argument for the before-and-after.
The verse that did not rhyme teaches more than the one that did.
