# Less is more

The story of DeLaCase, and why it is gone.

## The idea

A capital marks an entity or an interaction worth noticing.  
The name echoes De La Soul: three words, three beats.

The aim was never more capitals.  
It was prose whose structure a reader could see at a glance.

## What grew around it

- **2026-09-23:** the convention got its name.
- **2026-11-12:** the budget got finer rules: up to three per passage, a free initial,
  compound names counted once.
- **2026-11-13:** the Mini voice shipped with it on, then turned it off.
  With it on, the median output of a summary rose from 678 to 1122 tokens.
- **2026-11-27:** a [first measurement](delacase-measurement.md).
  Capitals alone added 7 tokens in 277. A model reader hit the ceiling with and without them.
  One human reader found the marked text easier to scan, and answered the plain one more precisely.
- **2027-01-02:** a [third run](cadencia-dove-token-benchmark.md#third-run-delacase-on-sonnet-55-across-effort-levels)
  at three effort levels. Applying the rule cost 4.4 to 6 times the output of plain text.

## What we learned

The capitals were cheap. Deciding where to put them was not.

Every refinement added something to count, and the model counted:
hidden reasoning went from almost nothing to hundreds or thousands of tokens,
while the visible text got only a little shorter.

Removing the count saved most of the cost, and marked so much that the marks stopped meaning anything.
Asking for restraint read well, and still cost about 2.6 times as much.

A convention meant to spend a few capitals ended up spending most of its budget on itself.

## Where it stands

The gain we could show was marginal, and the cost was not.  
DeLaCase was retired: the rule, the `de-la-case` skill, the optional mode in
`cadencia-dove-mini` and the `dove delacase` command.
[Cadencia Dove](../.agents/skills/cadencia-dove/SKILL.md) now carries how text flows.

The emoji limit and the naming check that lived in that command stay, under `dove check`.
Older pages keep their capitals. The last commit with the whole convention is `bcfb3ce`:

```
git show bcfb3ce:rules/de-la-case.md
```

## What it left us

We are asking whether our own harness is useful. DeLaCase is the first answer
that came from measuring, and this is how we ask from now on:

- Put a blank beside every claim: the same request, without the rule.
- Count what is billed, hidden reasoning included. Visible length misled us.
- Watch for rules that make the model count or check itself.
- Measure again when the model changes, and at more than one effort level.
- A gain has to reach a reader. Placement scores did not show one.
- Add negative controls: where the rule should stay silent, see that it does.
- When the gain stays marginal, remove it and keep the record.

Less is more.
