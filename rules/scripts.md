# Scripts

> Provisional. Written from practice, not yet weathered.

- Every program answers the same two scripts.  
  `build.sh` Makes the artefact. `run.sh` starts the service.
- Learn them once and every repository opens the same way.  
  A reader who knows one project can start the next.
- The script enters its own directory first.  
  It runs from anywhere, or it runs from one place only.

```sh
cd -- "$(dirname -- "$0")"
```

- One function per step, named by what it checks.  
  `verify_secret`, `install_packages`, `build_binary`.
- The calls live at the bottom, one per line.  
  Read the last four lines and you know the script.
- Build refuses to build what does not pass.  
  Format, then types, then tests, then the artefact.
- Run refuses to start what will fail at startup.  
  A missing secret costs one line here and a stack trace there.
- Run reads `.env` when present and says nothing when absent.  
  An exported variable wins; see [Constants](constants.md).
- A refusal names what it wanted and shows the line that works.  
  ❌ says what broke; the next line says what to type.
- The gate belongs to the script, never to the reader's memory.

The check costs one command.  
`ls build.sh run.sh` in every program directory.  
A missing one is a step living in someone's head.
