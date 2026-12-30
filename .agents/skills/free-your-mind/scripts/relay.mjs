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
