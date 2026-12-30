// The only file that knows about Gemini and the browser.
// Contract: https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/cli.md
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TOOL_VERSION = '1.17.0';
const THREAD_URL = 'https://gemini.google.com/app';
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
    if (!editor) return { err: 'no hay caja de texto (¿sesión o captcha?)' };
    if (editor.innerText.trim()) return { err: 'hay un borrador en la caja; no lo toco' };
    const count = replies().length;
    if (bundle !== null) {
      const input = [...document.querySelectorAll('input[type=file]')].find((i) => i.accept.includes('.txt'));
      if (!input) return { err: 'no hay dónde adjuntar' };
      const transfer = new DataTransfer();
      transfer.items.add(new File([bundle], 'bundle.txt', { type: 'text/plain' }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(6000);
      const area = document.querySelector('input-area-v2, .input-area-container') || document.body;
      if (!area.innerText.includes('bundle')) return { err: 'el adjunto no apareció' };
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
    return { err: 'el botón de enviar no se habilitó' };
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

function locateInstalledTool() {
  const hint = `instala: npm install -g chrome-devtools-mcp@${TOOL_VERSION}`;
  let folder;
  let manifest;
  try {
    folder = path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'chrome-devtools-mcp');
    manifest = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  } catch {
    throw new Error(hint);
  }
  if (manifest.version !== TOOL_VERSION) throw new Error(hint);
  return path.join(folder, manifest.bin['chrome-devtools']);
}

function createToolRunner() {
  let entry;
  return (args) => {
    entry ??= locateInstalledTool();
    const run = spawnSync(process.execPath, [entry, ...args], {
      encoding: 'utf8',
      env: { ...process.env, CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1' },
    });
    if (run.status !== 0) throw new Error(`navegador: ${`${run.stderr}${run.stdout}`.trim().slice(-300)}`);
    return run.stdout;
  };
}

export function createGeminiModel({ runTool = createToolRunner(), workDir = path.join(os.homedir(), '.free-your-mind') } = {}) {
  let runDir;
  let pageId;
  let started = false;
  let calls = 0;

  function evaluateInPage(source) {
    calls += 1;
    const script = path.join(runDir, `call-${calls}.js`);
    const result = path.join(runDir, `call-${calls}.json`);
    fs.writeFileSync(script, source);
    runTool(['evaluate_script', '--sourcePath', script, '--pageId', String(pageId), '--filePath', result, '--output-format=json']);
    if (!fs.existsSync(result)) throw new Error('la página no respondió');
    return JSON.parse(fs.readFileSync(result, 'utf8'));
  }

  return {
    openThread() {
      if (!runTool(['status']).includes('daemon is not running')) {
        throw new Error('hay otra sesión de chrome-devtools abierta; ciérrala con: chrome-devtools stop');
      }
      fs.mkdirSync(workDir, { recursive: true });
      runDir = fs.mkdtempSync(path.join(workDir, 'run-'));
      started = true;
      runTool(['start', '--autoConnect', '--performanceCrux=false', '--usageStatistics=false', `--workspace=${workDir}`, '--idleTimeout=30m']);
      const opened = JSON.parse(runTool(['new_page', THREAD_URL, '--output-format=json', '--rpc-timeout=150s']));
      const tab = opened.pages.find((page) => page.selected);
      if (!tab || tab.url.split(/[?#]/)[0] !== THREAD_URL) {
        throw new Error('no se abrió un chat nuevo de Gemini (¿falta iniciar sesión?)');
      }
      pageId = tab.id;
    },

    askModel(prompt, bundle) {
      const sent = evaluateInPage(writeSendScript(prompt, bundle));
      if (sent.err) throw new Error(sent.err);
      if (sent.left) throw new Error('el mensaje no se envió');
      let previous = '';
      let same = 0;
      for (const startedAt = Date.now(); Date.now() - startedAt < REPLY_TIMEOUT_MS; ) {
        const reply = evaluateInPage(writeReadScript(sent.count));
        const settled = !reply.busy && reply.text !== '' && reply.text === previous;
        same = settled ? same + 1 : 0;
        if (same >= STABLE_READS) return { blocks: reply.blocks, text: reply.text };
        previous = reply.text;
      }
      throw new Error('sin respuesta en 5 minutos (¿límite de uso?)');
    },

    closeThread({ keepTab }) {
      if (!started) return;
      started = false;
      try {
        if (!keepTab && pageId !== undefined) runTool(['close_page', String(pageId)]);
      } finally {
        fs.rmSync(runDir, { recursive: true, force: true });
        runTool(['stop']);
      }
    },
  };
}
