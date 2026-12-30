// Carries a task to a reasoning model and applies the files it returns.
// It names no vendor: see rules/providers.md.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const MAX_BUNDLE_BYTES = 500_000;
const MAX_FIX_ROUNDS = 2;
const TEST_OUTPUT_TAIL = 6000;
const EXIT_DONE = 0;
const EXIT_TESTS_FAIL = 1;
const EXIT_BLOCKED = 2;

const ENV_FILE = /^\.env(\..*)?$/i;

function refusePath(value) {
  throw new Error(`ruta rechazada: ${value}`);
}

function normalizeRepoPath(value) {
  return path.posix.normalize(String(value).replaceAll('\\', '/'));
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function resolveRealTarget(root, relative) {
  let existing = path.join(root, relative);
  const missing = [];
  while (!fs.existsSync(existing)) {
    missing.unshift(path.basename(existing));
    existing = path.dirname(existing);
  }
  return path.join(fs.realpathSync(existing), ...missing);
}

function isIgnored(root, relative) {
  return spawnSync('git', ['check-ignore', '-q', '--', relative], { cwd: root }).status === 0;
}

function checkOnePath(root, value) {
  const relative = normalizeRepoPath(value);
  if (path.isAbsolute(value) || relative === '..' || relative.startsWith('../')) refusePath(value);
  const real = resolveRealTarget(root, relative);
  if (!isInside(root, real)) refusePath(value);
  for (const candidate of [relative, path.relative(root, real).replaceAll('\\', '/')]) {
    const parts = candidate.split('/');
    if (parts.some((part) => part.toLowerCase() === '.git')) refusePath(value);
    if (ENV_FILE.test(parts.at(-1)) || isIgnored(root, candidate)) refusePath(value);
  }
  return relative;
}

export function checkFilePaths(repo, readPaths, newPaths) {
  const root = fs.realpathSync(repo);
  const read = readPaths.map((value) => checkOnePath(root, value));
  const create = newPaths.map((value) => checkOnePath(root, value));
  for (const file of read) {
    if (!fs.existsSync(path.join(root, file))) throw new Error(`no existe: ${file}`);
  }
  for (const file of create) {
    if (fs.existsSync(path.join(root, file))) throw new Error(`ya existe: ${file}`);
  }
  return { read, create };
}

function decodeText(file, bytes) {
  try {
    if (bytes.includes(0)) throw new Error('nul');
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`archivo binario o no UTF-8: ${file}`);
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
  if (Buffer.byteLength(bundle) > MAX_BUNDLE_BYTES) throw new Error('paquete demasiado grande');
  return { bundle, snapshot };
}

export function readReplyFiles(blocks, allowed) {
  const files = new Map();
  for (const raw of blocks) {
    const lines = String(raw).replaceAll('\r\n', '\n').trim().split('\n');
    const opening = lines[0].match(/^FILE: (.+)$/);
    if (!opening) continue;
    const name = opening[1].trim();
    const file = normalizeRepoPath(name);
    if (!allowed.includes(file)) throw new Error(`ruta no declarada: ${name}`);
    if (lines.length < 2 || lines.at(-1).trim() !== `END: ${name}`) throw new Error(`bloque incompleto: ${file}`);
    if (files.has(file)) throw new Error(`bloque repetido: ${file}`);
    files.set(file, lines.slice(1, -1).join('\n'));
  }
  if (files.size === 0) throw new Error('respuesta sin archivos');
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
  const writes = [...files].map(([file, content]) => {
    const target = path.join(repo, file);
    const original = snapshot.get(file);
    if (hasChanged(target, original)) throw new Error(`cambió mientras tanto: ${file}`);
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
    'No other code blocks. After the blocks, at most two sentences.',
    `Allowed paths: ${allowed.join(', ')}`,
  ].join('\n');
}

function runTestCommand(repo, command) {
  const run = spawnSync(command, { cwd: repo, shell: true, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return { passed: run.status === 0, output: `${run.stdout}${run.stderr}` };
}

function reportChanges(repo, written, created, print) {
  print(`archivos: ${written.join(', ')}`);
  const changed = written.filter((file) => !created.includes(file));
  if (changed.length > 0) {
    const diff = spawnSync('git', ['diff', '--stat', '--', ...changed], { cwd: repo, encoding: 'utf8' });
    if (diff.stdout.trim()) print(diff.stdout.trimEnd());
  }
  for (const file of written.filter((name) => created.includes(name))) {
    const lines = fs.readFileSync(path.join(repo, file), 'utf8').split('\n').length - 1;
    print(`nuevo: ${file} (${lines} líneas)`);
  }
}

export function runRelayTask({ repo, task, readPaths, newPaths = [], testCommand, model, print }) {
  const written = new Set();
  let created = [];
  let tests = 'no corrieron';
  let blocked = null;
  try {
    const { read, create } = checkFilePaths(repo, readPaths, newPaths);
    created = create;
    const allowed = [...read, ...create];
    const { bundle, snapshot } = packFileBundle(repo, read);
    const rules = writeFormatRules(allowed);
    model.openThread();
    let prompt = `${task.trim()}\n${rules}`;
    for (let round = 0; ; round += 1) {
      print('enviado');
      const { blocks } = model.askModel(prompt, round === 0 ? bundle : null);
      for (const file of applyReplyFiles(repo, readReplyFiles(blocks, allowed), snapshot)) written.add(file);
      if (!testCommand) break;
      const result = runTestCommand(repo, testCommand);
      tests = result.passed ? 'pasan' : 'fallan';
      if (result.passed || round === MAX_FIX_ROUNDS) break;
      prompt = `The tests fail. Fix it.\n\n${result.output.slice(-TEST_OUTPUT_TAIL)}\n${rules}`;
    }
  } catch (error) {
    blocked = error.message;
  }
  try {
    model.closeThread({ keepTab: blocked !== null });
  } catch (error) {
    print(`aviso: no se pudo cerrar el navegador: ${error.message}`);
  }
  print(blocked === null ? 'listo' : `bloqueado: ${blocked}`);
  if (written.size > 0) reportChanges(repo, [...written], created, print);
  print(`tests: ${tests}`);
  if (blocked !== null) return EXIT_BLOCKED;
  return tests === 'fallan' ? EXIT_TESTS_FAIL : EXIT_DONE;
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
      },
    });
    if (!values.task || !(values.read || values.new)) {
      throw new Error('uso: relay.mjs --task <archivo> --read <ruta> [--new <ruta>] [--test "<comando>"] [--repo <dir>]');
    }
    const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: values.repo ?? process.cwd(), encoding: 'utf8' });
    if (top.status !== 0) throw new Error('no es un repositorio git');
    const task = fs.readFileSync(values.task, 'utf8');
    const { createGeminiModel } = await import('./gemini.mjs');
    return runRelayTask({
      repo: path.resolve(top.stdout.trim()),
      task,
      readPaths: values.read ?? [],
      newPaths: values.new ?? [],
      testCommand: values.test,
      model: createGeminiModel(),
      print: (line) => console.log(line),
    });
  } catch (error) {
    console.log(`bloqueado: ${error.message}`);
    return EXIT_BLOCKED;
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
