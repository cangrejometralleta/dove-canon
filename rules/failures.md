# Failures

> Provisional. Written from practice, not yet weathered.

- A failure the program expected carries its own answer.  
  Declare the answer beside the reason, once.
- One type holds both halves.  
  The reason is for the reader; the answer is for the caller.
- Name the failure by the case, never by the number.  
  *Rut Taken* is a business fact.  
  *Conflict* is only how it ends.

```go
ErrRutTaken = faults.ReportTakenValue("rut is already Registered")
```

- A failure carrying no answer was never controlled.  
  It answers five hundred, because it is ours.
- Never guess on the caller's behalf.  
  A driver error reaching the edge as four hundred  
  Blames the caller for our own break.
- One function turns a failure into a number,  
  and the whole program holds exactly one.
- A constructor per kind reads better than a field.  
  *RefuseInvalidInput* Names the move; `status: 400` only sets it.
- The guard answers one way and explains nothing.  
  A caller who cannot prove itself learns only that.

Grep the codebase for the mapping.  
One hit is the rule working.  
Two hits is a decision that drifted.
