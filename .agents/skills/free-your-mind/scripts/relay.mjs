// Carries a task to a reasoning model and applies the files it returns.
// It names no vendor: see rules/providers.md.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const MAX_BUNDLE_BYTES = 500_000;
const MAX_FIX_ROUNDS = 2;
const TEST_OUTPUT_TAIL = 6000;
const TEST_TIMEOUT_MS = 10 * 60 * 1000;
const EXIT_DONE = 0;
const EXIT_TESTS_FAIL = 1;
const EXIT_BLOCKED = 2;

const ENV_FILE = /^\.env(\..*)?$/i;

function refusePath(value) {
  throw new Error(`path refused: ${value}`);
}

function normalizeRepoPath(value) {
  return path.posix.normalize(String(value).replaceAll('\\', '/'));
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function hasEntry(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

function resolveRealTarget(root, relative) {
  let existing = path.join(root, relative);
  const missing = [];
  while (!hasEntry(existing)) {
    missing.unshift(path.basename(existing));
    existing = path.dirname(existing);
  }
  try {
    return path.join(fs.realpathSync(existing), ...missing);
  } catch {
    return refusePath(relative);
  }
}

function resolveInside(root, relative) {
  const real = resolveRealTarget(root, relative);
  if (!isInside(root, real)) refusePath(relative);
  return real;
}

function mayBeIgnored(root, relative) {
  return spawnSync('git', ['check-ignore', '-q', '--', relative], { cwd: root }).status !== 1;
}

function checkOnePath(root, value) {
  const relative = normalizeRepoPath(value);
  if (path.isAbsolute(value) || relative === '..' || relative.startsWith('../')) refusePath(value);
  const resolved = path.relative(root, resolveInside(root, relative)).replaceAll('\\', '/');
  for (const candidate of [relative, resolved]) {
    const parts = candidate.split('/');
    if (parts.some((part) => part.toLowerCase() === '.git')) refusePath(value);
    if (ENV_FILE.test(parts.at(-1))) refusePath(value);
  }
  // git refuses to answer through a symlink, so it is asked about the real path.
  if (mayBeIgnored(root, resolved)) refusePath(value);
  return relative;
}

export function checkFilePaths(repo, readPaths, newPaths) {
  const root = fs.realpathSync(repo);
  const read = readPaths.map((value) => checkOnePath(root, value));
  const create = newPaths.map((value) => checkOnePath(root, value));
  for (const file of read) {
    if (!fs.existsSync(path.join(root, file))) throw new Error(`missing file: ${file}`);
  }
  for (const file of create) {
    if (fs.existsSync(path.join(root, file))) throw new Error(`file already exists: ${file}`);
  }
  return { read, create };
}

function decodeText(file, bytes) {
  try {
    if (bytes.includes(0)) throw new Error('nul');
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`binary or non-UTF-8 file: ${file}`);
  }
}

export function packFileBundle(repo, readPaths) {
  const snapshot = new Map();
  const sections = readPaths.map((file) => {
    const bytes = fs.readFileSync(path.join(repo, file));
    snapshot.set(file, bytes);
    return `=== FILE: ${file} ===\n${decodeText(file, bytes)}`;
  });
  const bundle = sections.join('\n');
  if (Buffer.byteLength(bundle) > MAX_BUNDLE_BYTES) throw new Error('bundle too large');
  return { bundle, snapshot };
}

export function readReplyFiles(blocks, allowed) {
  const files = new Map();
  for (const raw of blocks) {
    const lines = String(raw).replaceAll('\r\n', '\n').trim().split('\n');
    const opening = lines[0].match(/^FILE: (.+)$/);
    if (!opening) {
      if (/(FILE|END): \S/.test(`${lines[0]}\n${lines.at(-1)}`)) throw new Error('incomplete or malformed block');
      continue;
    }
    const name = opening[1].trim();
    const file = normalizeRepoPath(name);
    if (!allowed.includes(file)) throw new Error(`undeclared path: ${name}`);
    if (lines.length < 2 || lines.at(-1).trim() !== `END: ${name}`) throw new Error(`incomplete block: ${file}`);
    if (files.has(file)) throw new Error(`duplicate block: ${file}`);
    files.set(file, lines.slice(1, -1).join('\n'));
  }
  if (files.size === 0) throw new Error('reply has no files');
  return files;
}

function formatLikeOriginal(content, original) {
  const text = `${content.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').replace(/\n+$/, '')}\n`;
  if (!original) return text;
  const source = original.toString('utf8');
  const bom = source.startsWith('\uFEFF') ? '\uFEFF' : '';
  return bom + (source.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text);
}

function hasChanged(target, original) {
  if (!original) return fs.existsSync(target);
  return !fs.existsSync(target) || !fs.readFileSync(target).equals(original);
}

export function applyReplyFiles(repo, files, snapshot) {
  const root = fs.realpathSync(repo);
  const writes = [...files].map(([file, content]) => {
    resolveInside(root, file);
    const target = path.join(repo, file);
    const original = snapshot.get(file);
    if (hasChanged(target, original)) throw new Error(`changed meanwhile: ${file}`);
    return { file, target, original, next: Buffer.from(formatLikeOriginal(content, original)) };
  });
  const done = [];
  try {
    for (const write of writes) {
      done.push(write);
      fs.mkdirSync(path.dirname(write.target), { recursive: true });
      fs.writeFileSync(write.target, write.next);
    }
  } catch (error) {
    for (const write of done) {
      if (write.original) fs.writeFileSync(write.target, write.original);
      else fs.rmSync(write.target, { force: true });
    }
    throw error;
  }
  for (const write of writes) snapshot.set(write.file, write.next);
  return writes.map((write) => write.file);
}

function writeFormatRules(allowed) {
  return [
    '',
    'Reply format, strict: one fenced code block tagged text per file you change or create.',
    'Its first line is exactly "FILE: <path>" and its last line is exactly "END: <path>".',
    'Between them goes the COMPLETE final content: no diffs, no elisions.',
    'No other code blocks and no closing remarks.',
    'After the last block write one line exactly "DONE: <number of file blocks>".',
    `Allowed paths: ${allowed.join(', ')}`,
  ].join('\n');
}

function killProcessTree(child) {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)]);
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
}

function runTestCommand(repo, command, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(command, { cwd: repo, shell: true, detached: process.platform !== 'win32' });
    let output = '';
    let timedOut = false;
    const collect = (chunk) => {
      output = `${output}${chunk}`.slice(-TEST_OUTPUT_TAIL);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child);
    }, timeoutMs);
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ passed: status === 0 && !timedOut, timedOut, output });
    });
  });
}

function checkReplyComplete(files, text, mustCreate) {
  const missing = mustCreate.filter((file) => !files.has(file));
  if (missing.length > 0) throw new Error(`missing new files: ${missing.join(', ')}`);
  const counts = [...String(text).matchAll(/^DONE: (\d+)\s*$/gm)];
  if (Number(counts.at(-1)?.[1]) !== files.size) throw new Error('incomplete reply: file count not confirmed');
}

function reportChanges(repo, written, created, print) {
  print(`files: ${written.join(', ')}`);
  const changed = written.filter((file) => !created.includes(file));
  if (changed.length > 0) {
    const diff = spawnSync('git', ['diff', '--stat', '--', ...changed], { cwd: repo, encoding: 'utf8' });
    if (diff.stdout.trim()) print(diff.stdout.trimEnd());
  }
  for (const file of written.filter((name) => created.includes(name))) {
    const lines = fs.readFileSync(path.join(repo, file), 'utf8').split('\n').length - 1;
    print(`new: ${file} (${lines} lines)`);
  }
}

export async function runRelayTask({ repo, task, readPaths, newPaths = [], testCommand, testTimeoutMs = TEST_TIMEOUT_MS, model, print }) {
  const written = new Set();
  let created = [];
  let tests = 'not run';
  let blocked = null;
  try {
    const { read, create } = checkFilePaths(repo, readPaths, newPaths);
    created = create;
    const allowed = [...read, ...create];
    const { bundle, snapshot } = packFileBundle(repo, read);
    const rules = writeFormatRules(allowed);
    print('connecting (approve the connection if asked)');
    model.openThread();
    let prompt = `${task.trim()}\n${rules}`;
    for (let round = 0; ; round += 1) {
      print('sent');
      const { blocks, text } = model.askModel(prompt, round === 0 ? bundle || null : null);
      const files = readReplyFiles(blocks, allowed);
      checkReplyComplete(files, text, round === 0 ? create : []);
      for (const file of applyReplyFiles(repo, files, snapshot)) written.add(file);
      if (!testCommand) break;
      const result = await runTestCommand(repo, testCommand, testTimeoutMs);
      tests = result.passed ? 'passed' : result.timedOut ? 'failed (timed out)' : 'failed';
      if (result.passed || round === MAX_FIX_ROUNDS) break;
      prompt = `The tests fail. Fix it.\n\n${result.output}\n${rules}`;
    }
  } catch (error) {
    blocked = error.message;
  }
  try {
    model.closeThread({ keepTab: blocked !== null });
  } catch (error) {
    print(`warning: could not close the session: ${error.message}`);
  }
  print(blocked === null ? 'done' : `blocked: ${blocked}`);
  if (written.size > 0) reportChanges(repo, [...written], created, print);
  print(`tests: ${tests}`);
  if (blocked !== null) return EXIT_BLOCKED;
  return tests.startsWith('failed') ? EXIT_TESTS_FAIL : EXIT_DONE;
}

async function main(argv) {
  try {
    const { values } = parseArgs({
      args: argv,
      options: {
        task: { type: 'string' },
        read: { type: 'string', multiple: true },
        new: { type: 'string', multiple: true },
        test: { type: 'string' },
        repo: { type: 'string' },
        provider: { type: 'string' },
      },
    });
    if (!values.task || !(values.read || values.new)) {
      throw new Error('usage: relay.mjs --task <file> --read <path> [--new <path>] [--test "<command>"] [--repo <dir>] [--provider gemini|gemini-enterprise]');
    }
    const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: values.repo ?? process.cwd(), encoding: 'utf8' });
    if (top.status !== 0) throw new Error('not a git repository');
    const task = fs.readFileSync(values.task, 'utf8');
    const provider = values.provider ?? 'gemini';
    if (provider !== 'gemini' && provider !== 'gemini-enterprise') {
      throw new Error(`unknown provider: ${provider}`);
    }
    const modelModule = provider === 'gemini-enterprise'
      ? await import('./gemini-enterprise.mjs')
      : await import('./gemini.mjs');
    const model = provider === 'gemini-enterprise'
      ? modelModule.createGeminiEnterpriseModel()
      : modelModule.createGeminiModel();
    return await runRelayTask({
      repo: path.resolve(top.stdout.trim()),
      task,
      readPaths: values.read ?? [],
      newPaths: values.new ?? [],
      testCommand: values.test,
      model,
      print: (line) => console.log(line),
    });
  } catch (error) {
    console.log(`blocked: ${error.message}`);
    return EXIT_BLOCKED;
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
