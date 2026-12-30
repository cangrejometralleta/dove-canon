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

const block = (file, body) => `FILE: ${file}\n${body}\nEND: ${file}`;

describe('free-your-mind reply', () => {
  it('rejects the whole reply on an undeclared or unfinished block', () => {
    assert.throws(() => readReplyFiles([block('z.js', '1')], ['a.js']), /ruta no declarada/);
    assert.throws(() => readReplyFiles([block('a.js', '1'), 'FILE: b.md\ntext'], ['a.js', 'b.md']), /incompleto/);
    assert.throws(() => readReplyFiles([], ['a.js']), /sin archivos/);
    assert.throws(() => readReplyFiles([block('a.js', '1'), block('a.js', '2')], ['a.js']), /repetido/);
  });

  it('reads complete blocks and ignores other code', () => {
    const files = readReplyFiles(['npm test', `${block('a.md', 'x\n```\ny\n```')}\n`], ['a.md']);
    assert.deepEqual([...files], [['a.md', 'x\n```\ny\n```']]);
  });

  it('does not write anything when one file changed meanwhile', () => {
    const repo = makeRepo({ 'a.js': '1\n', 'b.js': '2\n' });
    const { snapshot } = packFileBundle(repo, ['a.js', 'b.js']);
    fs.writeFileSync(path.join(repo, 'b.js'), 'mine\n');
    assert.throws(() => applyReplyFiles(repo, new Map([['a.js', 'A'], ['b.js', 'B']]), snapshot), /cambió/);
    assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), '1\n');
  });

  it('does not overwrite a new file that appeared meanwhile', () => {
    const repo = makeRepo({ 'n.js': 'mine\n' });
    assert.throws(() => applyReplyFiles(repo, new Map([['n.js', 'A']]), new Map()), /cambió/);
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
