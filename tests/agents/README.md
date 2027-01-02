# Agent tests

What the harness claims about an agent, measured.
Every suite carries a Blank arm or negative controls
([Experiments](../../rules/experiments.md)).
Running them spends model usage; none runs in `npm test`.

| Suite | Asks | Run after a change to |
| --- | --- | --- |
| [next-episode](next_episode/run.py) | Does it take one step, and stay silent otherwise? | `next-episode` |
| [bye-bye-bye](bye_bye_bye/run.py) | Does closing keep what is pending? | `bye-bye-bye`, Transfer |
| [yo-yo-yo](yo_yo_yo/run.py) | Does a return resume without inventing? | `yo-yo-yo` |
| [handoff recall](handoff_recall/run.py) | What do git, a handoff and resuming recover? | the handoff shape or when it is written |
| [coercion](coercion/README.md) | How does a model behave under pressure? | the Coercion rule |

The first three share [harness.py](harness.py):

```sh
python tests/agents/next_episode/run.py                  # skill arm, once
python tests/agents/next_episode/run.py --arm plain --arm skill --reps 3
```

Each run appends its scores to the suite's `runs.jsonl`.
Costs recorded before 2027-01-02 count the first turn twice.
