# Tests

> Provisional. Written from practice, not yet weathered.

- Spell the expectation; never read it from the code under test.  
  A test that computes what it checks  
  agrees with itself and proves nothing.
- Work is not ready until tests cover its declared behavior. One passing happy path proves only that case.

```go
// Both sides Move together. The mutation passes.
if reply.Status != faults.ReadFaultStatus(want) {

// The table Says the number. The mutation fails.
if reply.Status != status {
```

- Prove it by mutation.  
  Break the declaration and run the test.  
  A test that still passes was never watching.
- A test name is a use case, not a method name.  
  *someone Enrols below the Enrolment Age*  
  beats *testAddStudentInvalidAge*.
- Arrive the way a caller arrives.  
  Cross the route, not the private helper.
- One fake stands in for every vendor.  
  A test that needs a port has found a missing provider.
- Keep one real test per guarantee only a real thing can give.  
  A unique index is one. A clock is another.
- The fake obeys the same rules as the store.  
  A fake that accepts what the store refuses hides the case.
- Pair contract smoke checks with seeded fuzzy inputs against
  boundaries, malformed payloads, and metacharacters; no invalid
  input may answer with a server error or drop the error envelope.

Count the declarations, then count the tests that reach them.  
The two numbers match, or the gap has a name.
