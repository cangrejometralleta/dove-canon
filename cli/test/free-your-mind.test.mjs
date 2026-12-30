import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  MAX_BUNDLE_BYTES,
  checkFilePaths,
  packFileBundle,
} from '../../.agents/skills/free-your-mind/scripts/relay.mjs';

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
      assert.throws(() => checkFilePaths(repo, [bad], []), /ruta rechazada/, bad);
    }
    assert.throws(() => checkFilePaths(repo, [], ['a.js']), /ya existe/);
    assert.throws(() => checkFilePaths(repo, ['nope.js'], []), /no existe/);
  });

  it('refuses a symlink that leaves the repo', () => {
    const repo = makeRepo({ 'a.js': 'x' });
    const outside = makeTempDir();
    fs.writeFileSync(path.join(outside, 'o.js'), 'x');
    fs.symlinkSync(outside, path.join(repo, 'link'), 'junction');
    assert.throws(() => checkFilePaths(repo, ['link/o.js'], []), /ruta rechazada/);
    assert.throws(() => checkFilePaths(repo, [], ['link/deep/new.js']), /ruta rechazada/);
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
    assert.throws(() => packFileBundle(repo, ['b.bin']), /binario/);
    assert.throws(() => packFileBundle(repo, ['c.txt']), /demasiado grande/);
  });
});
