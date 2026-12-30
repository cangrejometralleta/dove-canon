// Carries a task to a reasoning model and applies the files it returns.
// It names no vendor: see rules/providers.md.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const MAX_BUNDLE_BYTES = 500_000;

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
