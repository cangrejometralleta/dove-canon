# The test is an entry point

- A test runs from the outside and casts its own players.
  So does main. So does a script.
- Two entry points facing each other cast the same play twice.
- Ask an agent to test a script,
  and it writes a second script to hold the first one up:
  a fake vendor, a fake runtime, a fake network.
- The simulation grows until it owns more lines than the thing it watches,
  and then it is the thing that needs a test.
- The fake passes because the fake was written to pass.
  The machine was flattered after all.
- An entry point is not proven. It is read, and it is run.
- What deserves a test is the decision the script makes,
  and a decision worth testing wants to leave the script anyway.
- Move it inward, name it, and test it from the outside once.
  The script stays a story, and the test stays the only outside.
