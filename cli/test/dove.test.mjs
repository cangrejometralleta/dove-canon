import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  applyInstallActions,
  inspectProjectState,
  planInstallActions,
  readBundledSkills,
  resolveTargetClients,
  updateCanonInstallation,
} from '../src/canon.mjs';
import { runDoveCli } from '../src/commands.mjs';
import { renderDoveBanner } from '../src/logo.mjs';
import { createTheme, detectColorMode, stripAnsi } from '../src/theme.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
const tempDirs = [];

function makeTempDir(prefix = 'dove-cli-test-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeFakeVendorCanon(projectDir) {
  const vendor = path.join(projectDir, 'vendor', 'dove-canon');
  fs.mkdirSync(path.join(vendor, '.agents', 'agents'), { recursive: true });
  fs.mkdirSync(path.join(vendor, '.agents', 'skills', 'cadencia-dove-mini'), { recursive: true });
  fs.writeFileSync(path.join(vendor, '.agents', 'agents', 'dove.md'), '# Dove\n', 'utf8');
  fs.writeFileSync(
    path.join(vendor, '.agents', 'skills', 'cadencia-dove-mini', 'SKILL.md'),
    '---\nname: cadencia-dove-mini\ndescription: Mini voice\n---\n',
    'utf8'
  );
  return vendor;
}

function makeMemoryStream({ isTTY = false, columns = 100 } = {}) {
  let buffer = '';
  return {
    isTTY,
    columns,
    write(chunk) {
      buffer += String(chunk);
      return true;
    },
    read() {
      return buffer;
    },
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('Dove banner and theme', () => {
  it('detects plain mode when NO_COLOR is set or stream is not TTY', () => {
    assert.equal(detectColorMode({ stream: { isTTY: false }, env: {} }), 'none');
    assert.equal(detectColorMode({ stream: { isTTY: true }, env: { NO_COLOR: '1' } }), 'none');
    assert.equal(
      detectColorMode({ stream: { isTTY: true }, env: { COLORTERM: 'truecolor' } }),
      'truecolor'
    );
  });

  it('renders plain ASCII bubble banner without ANSI escapes when theme is disabled', () => {
    const out = renderDoveBanner({
      version: '0.1.0',
      subtitle: 'Test mode',
      theme: createTheme('none'),
      columns: 100,
    });
    assert.equal(out, stripAnsi(out));
    assert.match(out, /< Low, slow, and here to help\. >/);
    assert.match(out, /DOVE v0\.1\.0/);
  });

  it('renders side-by-side truecolor block portrait and rounded box on wide TTY', () => {
    const out = renderDoveBanner({
      version: '0.1.0',
      subtitle: 'Wide TTY',
      theme: createTheme('truecolor'),
      columns: 110,
    });
    assert.match(out, /╭─/);
    assert.match(out, /DOVE/);
    assert.match(out, /@joacorandom\/dove/);
    assert.match(out, /Low, slow, and here to help\./);
    assert.match(out, /\x1b\[38;2;/);
  });
});

describe('Canon inspection and installation', () => {
  it('inspects the repository root as self Canon with bundled skills', () => {
    const state = inspectProjectState(REPO_ROOT);
    assert.equal(state.canon.kind, 'self');
    assert.ok(state.skillCount >= 10);
    assert.equal(state.clients.claude.links[0].status, 'linked');
    assert.equal(state.clients.codex.links.every((item) => item.status === 'linked'), true);
  });

  it('wires relative symlinks for vendor/dove-canon without overwriting collisions', () => {
    const dir = makeTempDir();
    makeFakeVendorCanon(dir);
    fs.mkdirSync(path.join(dir, '.claude', 'agents'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.claude', 'agents', 'custom.md'), 'keep me\n', 'utf8');

    const state = inspectProjectState(dir);
    assert.equal(state.canon.kind, 'vendor');

    const clients = resolveTargetClients('claude,codex', state);
    const actions = planInstallActions({ state, packageRoot: REPO_ROOT, mode: 'full', clients });
    const results = applyInstallActions(actions, dir);

    const collision = results.find((item) => item.path === '.claude/agents');
    assert.equal(collision.status, 'collision');
    assert.equal(
      fs.readFileSync(path.join(dir, '.claude', 'agents', 'custom.md'), 'utf8'),
      'keep me\n'
    );

    const claudeSkills = results.find((item) => item.path === '.claude/skills');
    assert.equal(claudeSkills.status, 'applied');
    assert.equal(
      fs.readlinkSync(path.join(dir, '.claude', 'skills')),
      '../vendor/dove-canon/.agents/skills'
    );
    assert.equal(
      fs.readlinkSync(path.join(dir, '.codex', 'agents')),
      '../vendor/dove-canon/.agents/agents'
    );
  });

  it('installs and updates cadencia-dove-mini cleanly without cloning full Canon', () => {
    const dir = makeTempDir();
    const state = inspectProjectState(dir);
    const actions = planInstallActions({
      state,
      packageRoot: REPO_ROOT,
      mode: 'mini',
      clients: ['claude', 'codex'],
    });
    const results = applyInstallActions(actions, dir);
    assert.equal(results.every((item) => item.status === 'applied'), true);

    const installedPath = path.join(dir, '.claude', 'skills', 'cadencia-dove-mini', 'SKILL.md');
    assert.equal(fs.existsSync(installedPath), true);

    fs.writeFileSync(installedPath, 'stale\n', 'utf8');
    const updatedState = inspectProjectState(dir);
    assert.equal(updatedState.canon.kind, 'mini');

    const updateResult = updateCanonInstallation(updatedState, REPO_ROOT);
    assert.equal(updateResult.kind, 'mini');
    assert.ok(updateResult.updated.includes('.claude/skills/cadencia-dove-mini/SKILL.md'));
    assert.match(fs.readFileSync(installedPath, 'utf8'), /name: cadencia-dove-mini/);
  });

  it('keeps dry-run plans non-mutating', () => {
    const dir = makeTempDir();
    const state = inspectProjectState(dir);
    const actions = planInstallActions({
      state,
      packageRoot: REPO_ROOT,
      mode: 'mini',
      clients: ['claude'],
    });
    const results = applyInstallActions(actions, dir, { dryRun: true });
    assert.equal(results[0].status, 'planned');
    assert.equal(fs.existsSync(path.join(dir, '.claude')), false);
  });

  it('lists bundled skills from .agents/skills', () => {
    const skills = readBundledSkills(REPO_ROOT);
    const names = skills.map((item) => item.name);
    assert.ok(names.includes('cadencia-dove-mini'));
    assert.ok(names.includes('eli5'));
    assert.ok(names.includes('yo-yo-yo'));
  });
});

describe('CLI command runner', () => {
  it('supports --version, --help, skills, status, and dry-run init', async () => {
    const verOut = makeMemoryStream();
    assert.equal(await runDoveCli(['--version'], { stdout: verOut, packageRoot: REPO_ROOT }), 0);
    assert.match(verOut.read(), /^dove v\d+\.\d+\.\d+/);

    const helpOut = makeMemoryStream();
    assert.equal(
      await runDoveCli(['--help', '--plain'], { stdout: helpOut, packageRoot: REPO_ROOT }),
      0
    );
    assert.match(helpOut.read(), /dove init/);
    assert.match(helpOut.read(), /Low, slow, and here to help\./);

    const skillsOut = makeMemoryStream();
    assert.equal(
      await runDoveCli(['skills', '--no-logo', '--plain'], { stdout: skillsOut, packageRoot: REPO_ROOT }),
      0
    );
    assert.match(skillsOut.read(), /cadencia-dove-mini/);

    const dir = makeTempDir();
    const initOut = makeMemoryStream();
    assert.equal(
      await runDoveCli(
        ['init', '--mini', '--client', 'claude', '--dry-run', '--yes', '--dir', dir],
        { stdout: initOut, packageRoot: REPO_ROOT }
      ),
      0
    );
    assert.match(initOut.read(), /Dry Run Plan/);
    assert.equal(fs.existsSync(path.join(dir, '.claude')), false);
  });
});
