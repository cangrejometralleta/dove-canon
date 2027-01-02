# Entrypoints

> Provisional. Written from practice, not yet weathered.

- A program declares its entry points, or it has none a reader can trust.  
  What you enter through must be evident before you ask.
- Evident means named in the root, at the top, in one list.  
  A newcomer reads that list and runs the program.
- An entry point nobody listed is a door someone remembers.  
  Memory is not a door.
- See [Scripts](scripts.md) for what the two doors do.  
  This rule says how the doors are declared and multiplied.

## One Logic, one Shim per Platform

- A shim is the thin file a platform knows how to open,  
  and it does nothing but call the logic that lives elsewhere.
- It exists because the platform demands a `.cmd`, not a `.sh`.  
  The demand is about the extension, never about the work.
- Name, call, exit code. A fourth line is the shim starting to think,  
  and a shim that thinks is a wrapper, which is a second program.
- The logic lives once, in the language it thinks best in.  
  Every other platform calls it. None of them translates it.
- A script translated is a second script, and the second one lies.  
  Both start identical and part at the first fix only one received.
- A shim cannot diverge, because a shim decides nothing.
- One helper finds the interpreter, for every shim.  
  Five copies of that search go stale on the first new path.
- The pattern asks for an interpreter already installed over there.  
  Where you cannot assume one, rewrite, and test for the divergence.

```cmd
@echo off
rem Deploys the Project. The logic lives in the .sh.
call "%~dp0run-bash.cmd" deploy.sh %*
exit /b %errorlevel%
```

## The Order of the Search

- What you choose is not an interpreter. It is a toolbox.  
  Prefer the interpreter that sees the tools the script names.
- First the one that shares the system PATH.
- Then one from the PATH, launchers discarded.
- Then the foreign environment, path translated and said out loud.
- Then nothing: an address to install from, and a non-zero code.
- An interpreter that runs but cannot find its tools is worse than none.  
  It fails further in.

## The Invariants

- The shim propagates the exit code.  
  Without it, a Windows CI passes always.
- Inside parenthesized `if (...)` blocks in batch, use `!errorlevel!` with `setlocal enabledelayedexpansion`.  
  Plain `%errorlevel%` expands at parse time and hides wrapped failures.
- Capture `%~dp0` before `shift` in batch helpers (`for %%I in ("%~dp0.") do set "DIR=%%~fI"`), or use `shift /1`.  
  Plain `shift` overwrites `%0` with `%1` and breaks subdirectory shims (`backend/build.sh`).
- Normalize `\` to `/` before passing subdirectory scripts to WSL (`%SCRIPT:\=/%`).
- Never forward flags through `%2..%9` in batch helpers: `cmd.exe` splits `--flag=value` at `=` and drops tokens past `%9`.
- Shield POSIX tools launched from Git bash (`gcloud`) from store python aliases by setting `CLOUDSDK_PYTHON` in the helper when unset; probe `.venv/Scripts/python.exe` and `python` when `python3` is missing or an alias.
- Strip `\r` in format checks (`gofmt -l`) running on CRLF checkouts, or pin source line endings beside `.cmd` and `.sh` in `.gitattributes`.
- The shim resolves against itself with `%~dp0`, never the current directory.
- The line endings live in `.gitattributes`, not in each machine's editor.

  ```
  *.cmd text eol=crlf
  *.sh  text eol=lf
  ```

- The `.cmd` stays ASCII. Another codepage dirties the accents.
- A shim is read from here and proven only over there.  
  Until someone runs it on the platform, say it is unverified.

The check costs two commands.  
`rg -n 'build\.sh|run\.sh' README.md` Names the doors in the root.  
`wc -l *.cmd` Says no shim passed three lines plus `@echo off`.  
Every `.sh` with a shim beside it holds the logic alone.
