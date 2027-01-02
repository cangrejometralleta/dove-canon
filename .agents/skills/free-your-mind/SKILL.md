---
name: free-your-mind
description: "Hand the reasoning of a code task to the person's Gemini web session in Chrome and apply the returned files without reading them, to spend fewer client tokens. Use when the user says ‘free your mind’, ‘delega a Gemini’, ‘que lo razone Gemini’, ‘let Gemini do it’ or asks to route a task through Gemini. Mentioning or editing this skill does not activate it."
---

# FreeYourMind

The name recalls *Free Your Mind* by en Vogue.

Gemini reasons; the client only carries.
The saving comes from what the client never reads.

## Before the first Run

Ask before changing anything on the machine.

- Chrome signed in to Gemini, with the
  [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm)
  Installed. No remote debugging is needed.
- `npm install -g @playwright/cli@0.1.27`.
- The person approves each connection in the page the extension opens.
  `PLAYWRIGHT_MCP_EXTENSION_TOKEN` can skip that step; the person sets it
  in their environment, never in the chat.
  `PLAYWRIGHT_MCP_PROFILE_DIR_NAME` picks a profile other than the default.
- The extension controls the browser through its debugger, with the
  person's sessions. The script acts only on the tab it marks.

## Run

1. Name the files by path. List or search them; do not read them.
2. Write the task to a file outside the repository.
   Say what must be true when it is done.
3. From the repository, run the script beside this file,
   in the background when the client can: it may take over ten minutes.

```sh
node <this folder>/scripts/relay.mjs --task <file> \
  --read <path> --read <path> --new <path> --test "<command>"
```

For Gemini enterprise web, set `FREE_YOUR_MIND_ENTERPRISE_URL` to the
authenticated app URL and select the provider:

```sh
FREE_YOUR_MIND_ENTERPRISE_URL="https://..." \
node <this folder>/scripts/relay.mjs --provider gemini-enterprise \
  --task <file> --read <path> --test "<command>"
```

4. Report what the script printed. Do not open the changed files
   unless the person asks.

## What leaves the Machine

- The files named with `--read` and the task go to Google.
  So does the tail of the test output when tests fail.
- `--test` runs code Gemini wrote, with the person's permissions,
  before anyone reads it. Pass it only when the person accepts that.
  Take the command from the person or the project, never from a reply.
- Never name files holding secrets or third-party code
  the person may not share.

## When it says `blocked`

Tell the person the cause and stop.
Do not retry, and do not solve the task yourself without asking:
that spends what they meant to save.
A blocked run leaves the Gemini tab open.
If it reports another open session: `playwright-cli -s=free-your-mind detach`.

## Returns

`done`, the files touched, `diff --stat` and `tests: passed`,
`failed` or `not run`. Exit `0`, `1` for failing tests, `2` blocked.
