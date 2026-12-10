---
name: say-no-go
description: "Say no to blocked work or repeated cycles without adding a 'but', name what is missing and stop. Assesses whether progress is blocked by a missing dependency, caught in repeated reasoning without new evidence, or out of useful hypotheses. Use when the user says ‘I’m stuck’, ‘this isn’t working’, ‘we’re going in circles’, ‘estoy atascado’, ‘estoy pegado’, ‘no avanzamos’ or ‘esto no funciona’, asks ‘what’s blocking us?’, ‘how do we get unstuck?’, ‘¿qué nos bloquea?’ or ‘¿qué nos falta?’, asks what is missing to continue, when a Step meets a block, or when attempts repeat without new evidence."
---

# SayNoGo

Named for De La Soul's song, *Say No Go*.
Stop what cannot go on, name what is missing and stop there.
A plain no needs no "but": do not cushion a block with a fallback,
an alternative path or a topic switch.
A failed attempt is Evidence; repeating its explanation adds none.
Other skills call it when they meet a block or a cycle; it also answers a direct ask.

```mermaid
flowchart TD
    START["Blocked Step or repeated attempts"] --> EVIDENCE["Read attempts and results"]
    EVIDENCE --> COMPLETE{"Outcome already achieved?"}
    COMPLETE -- Yes --> REPORT["Report Complete · Stop"]
    COMPLETE -- No --> STATE{"What state fits the evidence?"}
    STATE -- Blocked --> NO["Say no · Name what is missing · Stop"]
    STATE -- Cycle --> CHECK{"Different useful check exists?"}
    STATE -- Can continue --> ACTION{"One clear action?"}
    STATE -- No useful hypothesis --> INPUT["Name exhausted paths and missing evidence · Stop"]
    CHECK -- Yes --> FOCUSED["Perform one focused check"]
    CHECK -- No --> STOP_CYCLE["Stop the cycle · Name missing evidence"]
    ACTION -- Yes --> FOCUSED
    ACTION -- No --> OPTIONS["Defer to GimmeGimmeGimme"]
    FOCUSED --> UPDATE["Report result · Update diagnosis"]
```

## Read the Current Knot

Recover the active Purpose, what would count as done,
and the latest attempts with their results.
Read only the conversation and relevant artifacts;
use `.handoff.md` as supporting context after checking that it is current.
Do not substitute the original topic for the active one.

Separate Facts from hypotheses. Name what each attempt changed or taught.
When evidence is missing, make one focused, authorized check
that could change the diagnosis. Do not repeat an unchanged failed attempt.
Do not ask the user for information already available locally.

## Determine the State

Assess these questions together; a Cycle can coexist with a Blocker.

- **Complete** — the requested outcome is already achieved.
  Report the evidence and stop; no new ideas are needed.
- **Can continue** — a useful authorized action can change the result
  or distinguish live hypotheses. Name that action and what it would reveal.
- **Blocked** — progress toward the requested outcome requires a specific
  unavailable input, access, decision or external change.
  Say no to the blocked work, name the dependency, the evidence
  and who or what can supply it, then stop.
- **Cycle** — attempts return to the same premise, action or conclusion
  without new evidence or a changed condition.
  Point to the repeated attempts; do not diagnose a cycle merely from duration.
  Stop that repetition and run one different observation only if one exists;
  otherwise stop and name what evidence is missing.
- **No useful hypothesis** — the considered approaches are exhausted
  and no discriminating next action can currently be named.
  Say which approaches were exhausted and what evidence is missing, then stop.
  This does not prove the problem is impossible.

When evidence is insufficient, say what remains Unknown.
Do not call uncertainty, difficulty or one failure a confirmed blocker.
These are conversational diagnoses; do not change a managed goal's status
unless its own lifecycle requirements are satisfied.

## Hold the Stop

If a focused check can break a cycle or resolve uncertainty,
name and perform that one check within existing authorization.
Report its result and update the diagnosis; do not start a retry loop.

When a dependency is required, say no to the dependent work plainly,
name the smallest missing input and who can supply it, and stop.
Do not work around the block with a guess, a stub or a wider permission than was granted.
Do not append a fallback, a side task, a menu or a topic switch to soften the no.
If the user later asks for options or another thread,
[GimmeGimmeGimme](../gimme-gimme-gimme/SKILL.md) or [SexyBack](../sexy-back/SKILL.md)
can handle that when asked.

When no useful hypothesis remains, name the exhausted approaches
and the kind of evidence needed, then stop.
Request delegation only when authorized; do not invent a new idea to fill the silence.

## Return the Diagnosis

Use the conversation's language and ordinary capitalization.
Keep the result to the state, its evidence and what is missing.
For example:

```text
Estamos en un ciclo: repetimos la misma consulta con el mismo resultado.
Falta comprobar si el archivo leído es el que usa el proceso.
Comprobé la ruta activa: apunta a otra copia. Podemos continuar desde allí.
```

```text
No podemos publicar: falta la credencial del mantenedor y nadie más la tiene.
El paso queda detenido hasta que llegue esa credencial.
```

If blocked, say no plainly, name what is missing and who can supply it, and stop.
If caught in a cycle with no different check left, name the repeated attempts
and the missing evidence, and stop.
If no blocker was found, say so with the next useful action.
Checkpoint a durable change or a diagnosis that changes the next step through
[RememberTheDay](../remember-the-day/SKILL.md).
A conversation-only assessment needs no checkpoint.
