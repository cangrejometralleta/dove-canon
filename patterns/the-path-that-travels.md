# The Path that Travels

- An absolute path names a machine.
  A relative one names a relationship.
  Only the second survives a clone.
- `/home/someone/src/project` works for one person, once.
  `../project` works for anyone who keeps the two checkouts side by side.
- The layout between two things outlives the place they sit in.
  Write down the layout, and let the place change.
- A symbolic link is the same idea written into the filesystem.
  It points by relationship, so it travels with the tree it lives in.

```text
CLAUDE.md      -> AGENTS.md
.claude/agents -> ../.agents/agents
.claude/skills -> ../.agents/skills
```

- Every target above starts from the link, never from a root.
  Move the whole repository and nothing breaks.
  Move one half alone and the link says so, loudly.
- A relative link breaks only when the pair moves apart.
  An absolute one breaks when anything moves at all.
- The same instinct writes a pair of repositories into a memory.
  `../../owner/other-repo` holds on any machine that keeps the layout.
  [Paired Repositories](../rules/paired-repositories.md) makes it a rule.
- One source, many entrances is this pattern in a tree.
  The link shares the instructions; it never copies them.
  [Vendor Integration](../rules/vendor-integration.md) holds the boundary.
- A link shares files, it does not convert them.
  Where a tool cannot follow one, generate the file from the source
  and mark it generated. A second copy maintained by hand will drift.
- A path that travels is verified, not trusted.
  Check the target exists before the work depends on it.
- Portable does not mean universal.
  A link needs a filesystem that keeps it, and a checkout that honours it.
- Convention over configuration, and simplicity over coverage.
  A layout every checkout keeps beats a setting that bends to each one.
  Declining a case is allowed: say it is not supported, and stop.
  A promise to cover every machine is the configuration this pattern avoids.
