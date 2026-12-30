import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  MAX_BUNDLE_BYTES,
  applyReplyFiles,
  readReplyFiles,
  runRelayTask,
  checkFilePaths,
  packFileBundle,
} from '../../.agents/skills/free-your-mind/scripts/relay.mjs';

import { createGeminiModel } from '../../.agents/skills/free-your-mind/scripts/gemini.mjs';
import { createGeminiEnterpriseModel } from '../../.agents/skills/free-your-mind/scripts/gemini-enterprise.mjs';

const tempDirs = [];

function makeTempDir() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'free-your-mind-test-')));
  tempDirs.push(dir);
  return dir;
}

function makeRepo(files) {
  const repo = makeTempDir();
  execFileSync('git', ['init', '-q'], { cwd: repo });
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(repo, name)), { recursive: true });
    fs.writeFileSync(path.join(repo, name), content);
  }
  return repo;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('free-your-mind paths and bundle', () => {
  it('refuses paths that must never travel', () => {
    const repo = makeRepo({ 'a.js': 'x', '.env': 'K=1', '.gitignore': 'secret.txt\n', 'secret.txt': 's' });
    for (const bad of ['../out.js', '.env', 'secret.txt', '.git/config', path.join(os.tmpdir(), 'x.js')]) {
      assert.throws(() => checkFilePaths(repo, [bad], []), /path refused/, bad);
    }
    assert.throws(() => checkFilePaths(repo, [], ['a.js']), /already exists/);
    assert.throws(() => checkFilePaths(repo, ['nope.js'], []), /missing file/);
  });

  it('refuses a symlink that leaves the repo', () => {
    const repo = makeRepo({ 'a.js': 'x' });
    const outside = makeTempDir();
    fs.writeFileSync(path.join(outside, 'o.js'), 'x');
    fs.symlinkSync(outside, path.join(repo, 'link'), 'junction');
    assert.throws(() => checkFilePaths(repo, ['link/o.js'], []), /path refused/);
    assert.throws(() => checkFilePaths(repo, [], ['link/deep/new.js']), /path refused/);
  });

  it('treats backslashes and ./ as the same path', () => {
    const repo = makeRepo({ 'src/a.js': 'x' });
    assert.deepEqual(checkFilePaths(repo, ['.\\src\\a.js'], ['./src/b.js']), {
      read: ['src/a.js'],
      create: ['src/b.js'],
    });
  });

  it('packs files with their path and refuses binary or oversized input', () => {
    const repo = makeRepo({
      'a.js': 'const a = 1;\n',
      'b.bin': Buffer.from([0, 255]),
      'c.txt': 'x'.repeat(MAX_BUNDLE_BYTES + 1),
    });
    assert.match(packFileBundle(repo, ['a.js']).bundle, /^=== FILE: a\.js ===\nconst a = 1;\n/);
    assert.throws(() => packFileBundle(repo, ['b.bin']), /binary/);
    assert.throws(() => packFileBundle(repo, ['c.txt']), /too large/);
  });
});

const block = (file, body) => `FILE: ${file}\n${body}\nEND: ${file}`;

describe('free-your-mind reply', () => {
  it('rejects the whole reply on an undeclared or unfinished block', () => {
    assert.throws(() => readReplyFiles([block('z.js', '1')], ['a.js']), /undeclared path/);
    assert.throws(() => readReplyFiles([block('a.js', '1'), 'FILE: b.md\ntext'], ['a.js', 'b.md']), /incomplete/);
    assert.throws(() => readReplyFiles([], ['a.js']), /no files/);
    assert.throws(() => readReplyFiles([block('a.js', '1'), block('a.js', '2')], ['a.js']), /duplicate/);
  });

  it('reads complete blocks and ignores other code', () => {
    const files = readReplyFiles(['npm test', `${block('a.md', 'x\n```\ny\n```')}\n`], ['a.md']);
    assert.deepEqual([...files], [['a.md', 'x\n```\ny\n```']]);
  });

  it('does not write anything when one file changed meanwhile', () => {
    const repo = makeRepo({ 'a.js': '1\n', 'b.js': '2\n' });
    const { snapshot } = packFileBundle(repo, ['a.js', 'b.js']);
    fs.writeFileSync(path.join(repo, 'b.js'), 'mine\n');
    assert.throws(() => applyReplyFiles(repo, new Map([['a.js', 'A'], ['b.js', 'B']]), snapshot), /changed meanwhile/);
    assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), '1\n');
  });

  it('does not overwrite a new file that appeared meanwhile', () => {
    const repo = makeRepo({ 'n.js': 'mine\n' });
    assert.throws(() => applyReplyFiles(repo, new Map([['n.js', 'A']]), new Map()), /changed meanwhile/);
  });

  it('keeps CRLF and BOM, and ends new files with one LF', () => {
    const repo = makeRepo({ 'a.js': '\uFEFFone\r\ntwo\r\n' });
    const { snapshot } = packFileBundle(repo, ['a.js']);
    const written = applyReplyFiles(repo, new Map([['a.js', 'x\ny'], ['d/n.js', 'z\n\n']]), snapshot);
    assert.deepEqual(written, ['a.js', 'd/n.js']);
    assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), '\uFEFFx\r\ny\r\n');
    assert.equal(fs.readFileSync(path.join(repo, 'd/n.js'), 'utf8'), 'z\n');
    applyReplyFiles(repo, new Map([['a.js', 'second\n']]), snapshot);
    assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), '\uFEFFsecond\r\n');
  });
});

const SCRIPTS = path.resolve(import.meta.dirname, '..', '..', '.agents', 'skills', 'free-your-mind', 'scripts');

function makeFakeModel(replies) {
  const calls = { asks: [], closes: [] };
  return {
    calls,
    openThread() {},
    askModel(prompt, bundle) {
      calls.asks.push({ prompt, bundle });
      const reply = replies[Math.min(calls.asks.length - 1, replies.length - 1)];
      if (reply instanceof Error) throw reply;
      return Array.isArray(reply) ? { blocks: reply, text: `DONE: ${reply.length}` } : reply;
    },
    closeThread(options) {
      calls.closes.push(options);
    },
  };
}

async function runFake(model, overrides = {}) {
  const repo = makeRepo({ 'a.js': 'old-secret-content\n' });
  let output = '';
  const code = await runRelayTask({
    repo,
    task: 'change it',
    readPaths: ['a.js'],
    newPaths: ['b.js'],
    model,
    print: (line) => { output += `${line}\n`; },
    ...overrides,
  });
  return { repo, code, output };
}

describe('free-your-mind relay', () => {
  const reply = [block('a.js', 'fresh-content'), block('b.js', 'born')];

  it('writes files and runs nothing without --test', async () => {
    const model = makeFakeModel([reply]);
    const { repo, code, output } = await runFake(model);
    assert.equal(code, 0);
    assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), 'fresh-content\n');
    for (const expected of ['connecting', 'sent', 'done', 'files: a.js, b.js', 'tests: not run', 'new: b.js']) {
      assert.ok(output.includes(expected), expected);
    }
    assert.doesNotMatch(output, /fresh-content|old-secret-content/);
    assert.match(model.calls.asks[0].prompt, /change it[\s\S]*FILE:[\s\S]*a\.js, b\.js/);
    assert.deepEqual(model.calls.closes, [{ keepTab: false }]);
  });

  it('stops as soon as the tests pass', async () => {
    const model = makeFakeModel([reply]);
    const { code, output } = await runFake(model, { testCommand: 'node -e "process.exit(0)"' });
    assert.equal(code, 0);
    assert.match(output, /tests: passed/);
    assert.equal(model.calls.asks.length, 1);
  });

  it('asks for at most two fixes', async () => {
    const model = makeFakeModel([reply]);
    const { code, output } = await runFake(model, { testCommand: 'node -e "console.log(\'boom\');process.exit(1)"' });
    assert.equal(code, 1);
    assert.match(output, /tests: failed/);
    assert.equal(model.calls.asks.length, 3);
    assert.deepEqual(model.calls.asks.slice(1).map((ask) => ask.bundle), [null, null]);
    assert.match(model.calls.asks[1].prompt, /boom/);
  });

  it('reports a model failure as blocked and keeps the tab', async () => {
    const model = makeFakeModel([new Error('no session')]);
    const { code, output } = await runFake(model);
    assert.equal(code, 2);
    assert.match(output, /blocked: no session/);
    assert.deepEqual(model.calls.closes, [{ keepTab: true }]);
  });

  it('runs when invoked through a symlinked folder', () => {
    const link = path.join(makeTempDir(), 'linked');
    fs.symlinkSync(SCRIPTS, link, 'junction');
    const run = spawnSync(process.execPath, [path.join(link, 'relay.mjs')], { encoding: 'utf8' });
    assert.equal(run.status, 2);
    assert.match(run.stdout, /blocked: .*--task/);
  });
});

function makeFakeTool({ sessions = '  (no browsers)', pages = [], url = 'https://gemini.google.com/app' } = {}) {
  const commands = [];
  const scripts = [];
  const runTool = (args) => {
    const [command, ...rest] = args.filter((arg) => !arg.startsWith('-s='));
    commands.push(command);
    if (command === 'list') return sessions;
    if (command !== 'run-code') return '';
    const code = fs.readFileSync(rest[rest.indexOf('--filename') + 1], 'utf8');
    scripts.push(code);
    if (code.includes('page.url()')) return JSON.stringify(url);
    if (code.includes('.close()')) return '';
    return JSON.stringify(pages.shift());
  };
  return { commands, scripts, runTool };
}

function openFakeModel(options, workDir = makeTempDir()) {
  const tool = makeFakeTool(options);
  return { ...tool, model: createGeminiModel({ runTool: tool.runTool, workDir }), workDir };
}

const makeTab = (marker) => ({
  closed: false,
  async evaluate(fn, arg) {
    const window = { __freeYourMind: marker };
    return Function('window', 'arg', `return (${fn})(arg)`)(window, arg);
  },
  async close() {
    this.closed = true;
  },
});

describe('free-your-mind Gemini adapter', () => {
  it('requires an enterprise URL and uses a separate browser session', () => {
    assert.throws(() => createGeminiEnterpriseModel({ threadUrl: '' }), /FREE_YOUR_MIND_ENTERPRISE_URL/);

    const tool = makeFakeTool({ url: 'https://enterprise.example/app' });
    const workDir = makeTempDir();
    const model = createGeminiEnterpriseModel({
      runTool: tool.runTool,
      workDir,
      threadUrl: 'https://enterprise.example/app',
    });
    model.openThread();
    model.closeThread({ keepTab: true });
    assert.ok(tool.commands.includes('attach'));
    assert.ok(tool.commands.includes('detach'));
  });

  it('refuses to share a browser session that is already open', () => {
    const { commands, model } = openFakeModel({ sessions: '- free-your-mind:\n  - status: open' });
    assert.throws(() => model.openThread(), /another session/);
    model.closeThread({ keepTab: true });
    assert.deepEqual(commands, ['list']);
  });

  it('stops before sending when the page is not usable, leaving the tab', () => {
    const { commands, scripts, model } = openFakeModel({ pages: [{ err: 'the box holds a draft' }] });
    model.openThread();
    assert.throws(() => model.askModel('p', 'b'), /draft/);
    model.closeThread({ keepTab: true });
    assert.equal(commands.at(-1), 'detach');
    assert.ok(!scripts.some((code) => code.includes('.close()')));
  });

  it('returns the reply once it stops changing, and leaves no files behind', () => {
    const done = { busy: false, text: 'answer', blocks: ['FILE: a\n1\nEND: a'] };
    const { commands, model, workDir } = openFakeModel({ pages: [{ count: 0, left: 0 }, done, done, done] });
    model.openThread();
    fs.mkdirSync(path.join(workDir, '.playwright-cli'));
    assert.deepEqual(model.askModel('p', 'b').blocks, ['FILE: a\n1\nEND: a']);
    model.closeThread({ keepTab: false });
    assert.deepEqual(commands.slice(0, 3), ['list', 'attach', 'tab-new']);
    assert.equal(commands.at(-1), 'detach');
    assert.deepEqual(fs.readdirSync(workDir), []);
  });

  it('closes only the tab it marked', async () => {
    const { scripts, model } = openFakeModel();
    model.openThread();
    model.closeThread({ keepTab: false });
    const marker = scripts[0].match(/"(fym-[^"]+)"/)[1];
    const [mine, theirs] = [makeTab(marker), makeTab(undefined)];
    await eval(`(${scripts.at(-1)})`)({ context: () => ({ pages: () => [theirs, mine] }) });
    assert.deepEqual([mine.closed, theirs.closed], [true, false]);
  });

  it('never drives a tab that is not a new chat', () => {
    const { scripts, model } = openFakeModel({ url: 'https://accounts.google.com/signin' });
    assert.throws(() => model.openThread(), /no new reasoning chat/);
    model.closeThread({ keepTab: true });
    assert.equal(scripts.length, 1);
  });

  it('fails when the prompt stays in the box', () => {
    const { model } = openFakeModel({ pages: [{ count: 0, left: 5 }] });
    model.openThread();
    assert.throws(() => model.askModel('p', null), /not sent/);
  });
});

describe('free-your-mind review fixes', () => {
  const run = (model, extra) => runFake(model, extra);

  it('rejects a reply with a malformed block beside a good one', () => {
    const bad = '// FILE: b.js\n2\nEND: b.js';
    assert.throws(() => readReplyFiles([block('a.js', '1'), bad], ['a.js', 'b.js']), /incomplete/);
  });

  it('blocks when a declared new file never arrives', async () => {
    const { repo, code, output } = await run(makeFakeModel([[block('a.js', 'x')]]));
    assert.equal(code, 2);
    assert.match(output, /missing new files: b\.js/);
    assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), 'old-secret-content\n');
  });

  it('blocks when the reply does not confirm its file count', async () => {
    const short = { blocks: [block('a.js', 'x'), block('b.js', 'y')], text: 'DONE: 3' };
    const { code, output } = await run(makeFakeModel([short]));
    assert.equal(code, 2);
    assert.match(output, /incomplete reply/);
  });

  it('refuses a dangling symlink, also when it appears before writing', () => {
    const repo = makeRepo({ 'a.js': 'x' });
    const outside = path.join(makeTempDir(), 'missing.js');
    fs.symlinkSync(outside, path.join(repo, 'dang.js'), 'file');
    assert.throws(() => checkFilePaths(repo, [], ['dang.js']), /path refused/);
    assert.throws(() => applyReplyFiles(repo, new Map([['dang.js', 'A']]), new Map()), /path refused/);
    assert.equal(fs.existsSync(outside), false);
  });

  it('refuses when git cannot say whether a file is ignored', () => {
    const inner = makeRepo({ 'secret.txt': 's', '.gitignore': 'secret.txt\n' });
    const repo = makeRepo({ 'a.js': 'x' });
    fs.cpSync(inner, path.join(repo, 'm'), { recursive: true });
    const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'ignore' });
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'i', '--allow-empty'], { cwd: path.join(repo, 'm') });
    execFileSync('git', ['add', '-f', '.gitignore'], { cwd: path.join(repo, 'm') });
    git('add', 'm');
    assert.throws(() => checkFilePaths(repo, ['m/secret.txt'], []), /path refused/);
  });

  it('kills a test run that never ends and reports it', async () => {
    const started = Date.now();
    const { code, output } = await run(makeFakeModel([[block('a.js', 'x'), block('b.js', 'y')]]), {
      testCommand: 'node -e "setInterval(() => {}, 1000)"',
      testTimeoutMs: 500,
    });
    assert.equal(code, 1);
    assert.match(output, /tests: failed \(timed out\)/);
    assert.ok(Date.now() - started < 30_000);
  });

  it('sends no attachment when there is nothing to read', async () => {
    const model = makeFakeModel([[block('b.js', 'y')]]);
    const { code } = await run(model, { readPaths: [] });
    assert.equal(code, 0);
    assert.equal(model.calls.asks[0].bundle, null);
  });

});
