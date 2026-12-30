// The only file that knows about Gemini and the browser.
// Contract: https://github.com/microsoft/playwright-cli/blob/main/skills/playwright-cli/references/session-management.md
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TOOL_VERSION = '0.1.27';
const SESSION = 'free-your-mind';
const APPROVAL_TIMEOUT_MS = 2 * 60 * 1000;
const CALL_TIMEOUT_MS = 3 * 60 * 1000;
const IDLE_DETACH_MS = 30 * 60 * 1000;
const GEMINI_THREAD_URL = 'https://gemini.google.com/app';
const REPLY_TIMEOUT_MS = 5 * 60 * 1000;
const STABLE_READS = 2;

const PAGE_HELPERS = `
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const sendButton = () => document.querySelector('button.send-button, button[aria-label="Enviar mensaje"], button[aria-label="Send message"]');
  const isBusy = () => !!document.querySelector('button.send-button.stop, button[aria-label*="Detener"], button[aria-label*="Stop response"]');
  const replies = () => [...document.querySelectorAll('model-response')];
`;

function writeSendScript(prompt, bundle) {
  return `async () => {${PAGE_HELPERS}
    const prompt = ${JSON.stringify(prompt)};
    const bundle = ${JSON.stringify(bundle)};
    let editor;
    for (let i = 0; i < 40 && !(editor = document.querySelector('.ql-editor')); i++) await sleep(500);
    if (!editor) return { err: 'no input box (session or captcha?)' };
    if (editor.innerText.trim()) return { err: 'the box holds a draft; leaving it' };
    const count = replies().length;
    if (bundle !== null) {
      const input = [...document.querySelectorAll('input[type=file]')].find((i) => i.accept.includes('.txt'));
      if (!input) return { err: 'no file input' };
      const transfer = new DataTransfer();
      transfer.items.add(new File([bundle], 'bundle.txt', { type: 'text/plain' }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(6000);
      const area = document.querySelector('input-area-v2, .input-area-container') || document.body;
      if (!area.innerText.includes('bundle')) return { err: 'attachment did not appear' };
    }
    editor.focus();
    document.execCommand('insertText', false, prompt);
    for (let i = 0; i < 60; i++) {
      await sleep(500);
      const button = sendButton();
      if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true') {
        button.click();
        await sleep(1500);
        return { count, left: editor.innerText.trim().length };
      }
    }
    return { err: 'send button never enabled' };
  }`;
}

function writeReadScript(count) {
  return `async () => {${PAGE_HELPERS}
    await sleep(4000);
    const all = replies();
    if (all.length <= ${Number(count)}) return { busy: true, text: '', blocks: [] };
    const last = all.at(-1);
    return {
      busy: isBusy(),
      text: last.innerText,
      blocks: [...last.querySelectorAll('code-block code, pre code')].map((code) => code.textContent),
    };
  }`;
}

// Every step after opening runs on the tab carrying this run's marker, never on another.
function writeOwnTabScript(marker, action) {
  return `async (page) => {
    for (const tab of page.context().pages()) {
      const mine = await tab.evaluate((expected) => window.__freeYourMind === expected, ${JSON.stringify(marker)}).catch(() => false);
      if (mine) return ${action};
    }
    throw new Error('own tab is gone');
  }`;
}

function writeMarkScript(marker) {
  return `async (page) => {
    await page.evaluate((mine) => { window.__freeYourMind = mine; }, ${JSON.stringify(marker)});
    return page.url();
  }`;
}

function locateInstalledTool() {
  const hint = `install: npm install -g @playwright/cli@${TOOL_VERSION}`;
  let folder;
  let manifest;
  try {
    folder = path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), '@playwright', 'cli');
    manifest = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  } catch {
    throw new Error(hint);
  }
  if (manifest.version !== TOOL_VERSION) throw new Error(hint);
  return path.join(folder, manifest.bin['playwright-cli']);
}

function createToolRunner(workDir) {
  let entry;
  return (args) => {
    entry ??= locateInstalledTool();
    const approving = args.includes('attach');
    const run = spawnSync(process.execPath, [entry, ...args], {
      cwd: workDir,
      encoding: 'utf8',
      timeout: approving ? APPROVAL_TIMEOUT_MS : CALL_TIMEOUT_MS,
      maxBuffer: 32 * 1024 * 1024,
    });
    if (approving && run.error?.code === 'ETIMEDOUT') throw new Error('connection not approved in time');
    if (run.status !== 0 || run.stdout.startsWith('### Error')) {
      throw new Error(`browser: ${`${run.stderr}${run.stdout}`.trim().slice(-300)}`);
    }
    return run.stdout;
  };
}

export function createBrowserModel({
  runTool,
  workDir = path.join(os.homedir(), '.free-your-mind'),
  threadUrl = GEMINI_THREAD_URL,
  session = SESSION,
} = {}) {
  const run = runTool ?? createToolRunner(workDir);
  const marker = `fym-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const sessionArgument = `-s=${session}`;
  let runDir;
  let attached = false;
  let marked = false;
  let calls = 0;

  function runInBrowser(source) {
    calls += 1;
    const script = path.join(runDir, `call-${calls}.js`);
    fs.writeFileSync(script, source);
    const output = run([sessionArgument, 'run-code', '--filename', script, '--raw']).trim();
    return output ? JSON.parse(output) : undefined;
  }

  function evaluateInPage(source) {
    const result = runInBrowser(writeOwnTabScript(marker, `tab.evaluate(${source})`));
    if (result === undefined) throw new Error('page did not respond');
    return result;
  }

  return {
    openThread() {
      fs.mkdirSync(workDir, { recursive: true });
      if (run(['list']).includes(`- ${session}:`)) {
        throw new Error(`another session is open; close it with: playwright-cli -s=${SESSION} detach`);
      }
      runDir = fs.mkdtempSync(path.join(workDir, 'run-'));
      run(['attach', '--extension=chrome', `--session=${session}`, `--idle-timeout=${IDLE_DETACH_MS}`]);
      attached = true;
      run([sessionArgument, 'tab-new', threadUrl]);
      const url = String(runInBrowser(writeMarkScript(marker)));
      if (url.split(/[?#]/)[0] !== threadUrl.split(/[?#]/)[0]) {
        throw new Error('no new reasoning chat opened (signed in?)');
      }
      marked = true;
    },

    askModel(prompt, bundle) {
      const sent = evaluateInPage(writeSendScript(prompt, bundle));
      if (sent.err) throw new Error(sent.err);
      if (sent.left) throw new Error('message was not sent');
      let previous = '';
      let same = 0;
      for (const startedAt = Date.now(); Date.now() - startedAt < REPLY_TIMEOUT_MS; ) {
        const reply = evaluateInPage(writeReadScript(sent.count));
        const settled = !reply.busy && reply.text !== '' && reply.text === previous;
        same = settled ? same + 1 : 0;
        if (same >= STABLE_READS) return { blocks: reply.blocks, text: reply.text };
        previous = reply.text;
      }
      throw new Error('no reply in 5 minutes (usage limit?)');
    },

    closeThread({ keepTab }) {
      try {
        if (attached && marked && !keepTab) runInBrowser(writeOwnTabScript(marker, 'tab.close()'));
      } finally {
        try {
          if (attached) run([sessionArgument, 'detach']);
        } finally {
          attached = false;
          if (runDir) fs.rmSync(runDir, { recursive: true, force: true });
          // Snapshots the tool leaves behind hold page content.
          if (runDir) fs.rmSync(path.join(workDir, '.playwright-cli'), { recursive: true, force: true });
        }
      }
    },
  };
}

export function createGeminiModel(options = {}) {
  return createBrowserModel({
    ...options,
    threadUrl: options.threadUrl ?? GEMINI_THREAD_URL,
    session: options.session ?? SESSION,
  });
}
