# The Lever and the Tape

- Opening, advancing and closing are three session anchors.
  TIL is available throughout the main flow and ends the closing turn.
  Nobody designed a machine; a machine appeared.

```mermaid
flowchart TD
    HEY["yo-yo-yo<br/>Open · Read the Tape"]
    OPTIONS["gimme-gimme-gimme<br/>Frame up to three paths · Wait for choice"]
    NEXT["next-episode<br/>Advance · Move one Cell"]
    BYE["bye-bye-bye<br/>Close · Write the Tape"]
    TIL["til<br/>Recap since the latest TIL or YoYoYo"]
    CLOSE_TIL["Three-act TIL<br/>Then stop"]
    END["Session ends"]

    BACK["sexy-back<br/>Roll up the detour · Return to the origin"]
    UNBLOCK["say-no-go<br/>Say no · Name the block or cycle · Stop"]
    CHECKPOINT["remember-the-day<br/>Save the current Thread"]
    TRANSFER["bye-bye-bye<br/>Pass the Thread to a paired repository"]
    PAYLOAD["Build a small context graph"]
    H_INTENT["Intent · root"]
    H_EVIDENCE["Done · State"]
    H_OPEN["Open · Blockers"]
    H_REFS["Related repositories · Logs"]
    H_NEXT["One Next · destination"]
    COPY["Return receiver .handoff.md<br/>as a copy-ready block"]
    PASTE["User copies it to destination root"]
    OPEN["yo-yo-yo reads the handoff<br/>Receiver owns active Next"]
    WAIT["Wait for the next Request"]
    COMMIT["Push It<br/>Group · Validate · Commit"]
    PUSH_CHECK{"Requested or configured destination<br/>and Git permits push?"}
    PUSH["Push to that destination<br/>without asking again"]
    PUSHED["Report the pushed branch<br/>as a warning"]
    PUSH_STOP["Report the exact blocker<br/>and stop"]

    HEY -- "Name one next Step" --> WAIT
    WAIT -- "Ask for paths from the current state" --> OPTIONS
    OPTIONS -- "Numbered choice" --> NEXT
    OPTIONS -- "No choice yet · Wait" --> WAIT
    WAIT -- "next · go · vamos · sigues · let's go · come on · selected Option" --> NEXT
    NEXT -- "Durable edit, decision or Validation" --> CHECKPOINT
    CHECKPOINT -- "Write .handoff.md" --> WAIT
    NEXT -- "No durable Change" --> WAIT
    NEXT -- "Next action belongs in a paired repo" --> TRANSFER
    TRANSFER --> PAYLOAD
    PAYLOAD --> COPY
    PAYLOAD --> H_INTENT
    H_INTENT --> H_EVIDENCE
    H_INTENT --> H_OPEN
    H_INTENT --> H_REFS
    H_INTENT --> H_NEXT
    H_EVIDENCE --> H_NEXT
    H_OPEN --> H_NEXT
    H_REFS --> H_EVIDENCE
    COPY --> PASTE
    PASTE --> OPEN
    OPEN --> NEXT
    WAIT -- "Request return to the origin" --> BACK
    WAIT -- "Ask for a TIL" --> TIL
    TIL --> WAIT
    BACK -- "Durable change or Decision" --> CHECKPOINT
    BACK -- "No durable change" --> WAIT
    WAIT -- "Ask about blockers or repeated reasoning" --> UNBLOCK
    NEXT -- "Before an unchanged retry" --> UNBLOCK
    OPTIONS -- "Progress blocked" --> UNBLOCK
    UNBLOCK -- "Diagnosis changes the next step" --> CHECKPOINT
    UNBLOCK -- "Conversation only · Blocked or stopped" --> WAIT
    WAIT -- "Request commit and Push" --> COMMIT
    COMMIT --> PUSH_CHECK
    PUSH_CHECK -- Yes --> PUSH
    PUSH --> PUSHED
    PUSHED -- "Record the durable Result" --> CHECKPOINT
    PUSH_CHECK -- "Destination unclear or Git rejects" --> PUSH_STOP
    WAIT -- "bye dove · request Handoff" --> BYE
    BYE -- "Write Handoff, then recap" --> CLOSE_TIL
    CLOSE_TIL --> END
    END -- "Next session · yo dove" --> HEY
```

Cadencia Dove carries through every turn: one visible thread, legible choices
and short paragraphs that leave room for a thought to land. The person chooses
whether music accompanies the work. For the author, hip hop and pop can sit
beside typing or structured reading because their familiar rhythms are easy to
follow without demanding constant attention. Music is a companion, never a
condition for entering the flow.

- The name is the lever. A triple chant pulls it,
  and the pull is ritual — cheap, loud, and wanted.
- The handoff is the tape. State lives outside the head,
  so any session can read where the last one stopped.
- One step per invocation is the head moving one cell.
  Read the tape, take the step, write the next symbol, halt.
- Opening, advancing and closing form a ring across sessions.
  The next request chooses the transition.
  A halt after one step leaves the session open.
- [GimmeGimmeGimme](../.agents/skills/gimme-gimme-gimme/SKILL.md) frames up to three
  distinct, grounded paths at a decision point. If progress is blocked, it
  routes the diagnosis to `say-no-go`. The selected path returns to
  `next-episode`; showing options takes no step by itself.
- [RememberTheDay](../.agents/skills/remember-the-day/SKILL.md) Saves a durable change during work.
  [ByeByeBye](../.agents/skills/bye-bye-bye/SKILL.md) Expands that state when the session closes.
  Both write `.handoff.md`; the next opening reads it.
- [Transfer](../.agents/skills/bye-bye-bye/references/transfer.md) passes the active thread between paired repositories without closing the session.
  It returns a copy-ready `.handoff.md` whose intent connects the evidence, open work, references and one `Next`.
- [PushIt](../.agents/skills/push-it/SKILL.md) Publishes when requested.
  Feature commits come first; one push follows successful validation and commits,
  then the project's own configured deploy.
  Publication does not close the session.
- [2Become1](../.agents/skills/2-become-1/SKILL.md) Checks the scope as work accumulates.
  It keeps one intent in view before another step compounds it.
- A machine that takes two steps cannot be stopped between them.
  The halt is what makes the ritual safe to repeat.
- The chance is only in the chant, never in the transition.
  A lever that surprises is a slot machine.
  A lever that resolves is a groove.

- [SexyBack](../.agents/skills/sexy-back/SKILL.md) Returns to the original purpose when requested.
  The detour keeps its results and pending work.
- [SayNoGo](../.agents/skills/say-no-go/SKILL.md) Stops blocked work or repeated cycles and names what is missing.
  It says no plainly and stops without adding a fallback or topic switch.
  A blocker needs a dependency; a cycle needs new evidence.
  Exhausted hypotheses need another observation.
