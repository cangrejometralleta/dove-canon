import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_CLIENT_IDS,
  CANON_REPO_URL,
  CLIENT_SPECS,
  DEFAULT_CLIENTS,
  MINI_SKILL_NAME,
  VENDOR_REL_DIR,
} from './constants.mjs';

function existsSafe(filePath) {
  try {
    fs.lstatSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function isGitWorktree(dir) {
  return existsSafe(path.join(dir, '.git'));
}

function isSubmoduleRegistered(dir, relPath) {
  const modulesFile = path.join(dir, '.gitmodules');
  if (!fs.existsSync(modulesFile)) return false;
  return fs.readFileSync(modulesFile, 'utf8').includes(relPath);
}

/**
 * Run a git command inside a target working directory.
 */
export function runGitCommand(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/**
 * Detect how Dove Canon is currently installed in targetDir.
 */
export function detectCanonSource(targetDir) {
  const selfAgent = path.join(targetDir, '.agents', 'agents', 'dove.md');
  const selfRules = path.join(targetDir, 'RULES.md');
  if (fs.existsSync(selfAgent) && fs.existsSync(selfRules)) {
    return { kind: 'self', root: targetDir, relPrefix: '' };
  }

  const vendorRoot = path.join(targetDir, VENDOR_REL_DIR);
  const vendorAgent = path.join(vendorRoot, '.agents', 'agents', 'dove.md');
  if (fs.existsSync(vendorAgent)) {
    return { kind: 'vendor', root: vendorRoot, relPrefix: VENDOR_REL_DIR };
  }

  const hasMini = ALL_CLIENT_IDS.some((id) => {
    const miniFile = path.join(targetDir, CLIENT_SPECS[id].miniSkillDir, MINI_SKILL_NAME, 'SKILL.md');
    return fs.existsSync(miniFile);
  });
  if (hasMini) {
    return { kind: 'mini', root: null, relPrefix: '' };
  }

  return { kind: 'none', root: null, relPrefix: '' };
}

function inspectEntranceLink(targetDir, linkRel, canonSource, targetFromVendor) {
  const absLink = path.join(targetDir, linkRel);
  if (!existsSafe(absLink)) {
    return { link: linkRel, status: 'missing', target: null };
  }

  const stat = fs.lstatSync(absLink);
  if (canonSource.kind === 'self' && linkRel === targetFromVendor && stat.isDirectory()) {
    return { link: linkRel, status: 'linked', target: 'canonical source' };
  }

  if (!stat.isSymbolicLink()) {
    return { link: linkRel, status: 'collision', target: null };
  }

  const rawTarget = fs.readlinkSync(absLink);
  const resolved = path.resolve(path.dirname(absLink), rawTarget);
  if (!fs.existsSync(resolved)) {
    return { link: linkRel, status: 'broken', target: rawTarget };
  }

  if (canonSource.root) {
    const expected = path.join(canonSource.root, targetFromVendor);
    if (fs.existsSync(expected) && fs.realpathSync(resolved) === fs.realpathSync(expected)) {
      return { link: linkRel, status: 'linked', target: rawTarget };
    }
    return { link: linkRel, status: 'collision', target: rawTarget };
  }

  return { link: linkRel, status: 'linked', target: rawTarget };
}

/**
 * Inspect project Canon installation, client links, and workspace markers.
 */
export function inspectProjectState(targetDir) {
  const resolvedDir = path.resolve(targetDir);
  const canon = detectCanonSource(resolvedDir);
  const clients = {};

  for (const id of ALL_CLIENT_IDS) {
    const spec = CLIENT_SPECS[id];
    const links = spec.fullLinks.map((entry) =>
      inspectEntranceLink(resolvedDir, entry.link, canon, entry.targetFromVendor)
    );
    const miniFile = path.join(resolvedDir, spec.miniSkillDir, MINI_SKILL_NAME, 'SKILL.md');
    const detected = spec.detectDirs.some((marker) => existsSafe(path.join(resolvedDir, marker)));
    clients[id] = {
      id,
      label: spec.label,
      detected,
      links,
      hasMini: fs.existsSync(miniFile),
    };
  }

  const skillsSource = canon.root ? canon.root : null;
  const skillCount = skillsSource ? readBundledSkills(skillsSource).length : 0;

  return {
    targetDir: resolvedDir,
    isGitRepo: isGitWorktree(resolvedDir),
    hasHandoff: fs.existsSync(path.join(resolvedDir, '.handoff.md')),
    canon,
    skillCount,
    clients,
  };
}

/**
 * Pick target clients from explicit flag values or workspace auto-detection.
 */
export function resolveTargetClients(clientArg, state) {
  if (clientArg === 'all') {
    return [...ALL_CLIENT_IDS];
  }
  if (clientArg && clientArg !== 'auto') {
    const chosen = clientArg
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    for (const id of chosen) {
      if (!CLIENT_SPECS[id]) {
        throw new Error(`Unknown client "${id}". Expected: ${ALL_CLIENT_IDS.join(', ')}, auto, all.`);
      }
    }
    return [...new Set(chosen)];
  }

  const detected = ALL_CLIENT_IDS.filter((id) => state.clients[id].detected);
  return detected.length > 0 ? detected : [...DEFAULT_CLIENTS];
}

/**
 * Build a deterministic list of install actions without mutating the workspace.
 */
export function planInstallActions({ state, packageRoot, mode, clients }) {
  const actions = [];

  if (mode === 'mini') {
    const src = path.join(packageRoot, '.agents', 'skills', MINI_SKILL_NAME, 'SKILL.md');
    for (const id of clients) {
      const destRel = path.posix.join(CLIENT_SPECS[id].miniSkillDir, MINI_SKILL_NAME, 'SKILL.md');
      const destAbs = path.join(state.targetDir, destRel);
      if (existsSafe(destAbs)) {
        const same = fs.existsSync(destAbs) && fs.readFileSync(destAbs, 'utf8') === fs.readFileSync(src, 'utf8');
        actions.push(
          same
            ? { type: 'skip-current', path: destRel, client: id }
            : { type: 'collision', path: destRel, client: id, reason: 'existing file differs' }
        );
      } else {
        actions.push({ type: 'copy-mini', src, path: destRel, client: id });
      }
    }
    return actions;
  }

  let relPrefix = state.canon.relPrefix;
  if (state.canon.kind === 'none' || state.canon.kind === 'mini') {
    const method = state.isGitRepo ? 'submodule' : 'clone';
    actions.push({ type: 'fetch-canon', method, path: VENDOR_REL_DIR, repoUrl: CANON_REPO_URL });
    relPrefix = VENDOR_REL_DIR;
  }

  const seenLinks = new Set();
  for (const id of clients) {
    for (const entry of CLIENT_SPECS[id].fullLinks) {
      if (seenLinks.has(entry.link)) continue;
      seenLinks.add(entry.link);

      const desiredTarget = path.posix.relative(
        path.posix.dirname(entry.link),
        relPrefix ? path.posix.join(relPrefix, entry.targetFromVendor) : entry.targetFromVendor
      );
      const absLink = path.join(state.targetDir, entry.link);

      if (!existsSafe(absLink)) {
        actions.push({ type: 'symlink', path: entry.link, target: desiredTarget, client: id });
        continue;
      }

      const existing = state.clients[id].links.find((item) => item.link === entry.link);
      if (
        existing?.status === 'linked' &&
        (existing.target === desiredTarget || existing.target === 'canonical source')
      ) {
        actions.push({ type: 'skip-linked', path: entry.link, target: desiredTarget, client: id });
      } else {
        actions.push({
          type: 'collision',
          path: entry.link,
          client: id,
          reason: existing?.status === 'broken' ? 'broken symlink exists' : 'path already exists',
        });
      }
    }
  }

  return actions;
}

/**
 * Execute planned install actions and verify every created symlink resolves.
 */
export function applyInstallActions(actions, targetDir, { dryRun = false, gitRunner = runGitCommand } = {}) {
  const results = [];

  for (const action of actions) {
    if (dryRun || action.type === 'skip-linked' || action.type === 'skip-current' || action.type === 'collision') {
      results.push({ ...action, status: dryRun ? 'planned' : action.type });
      continue;
    }

    if (action.type === 'fetch-canon') {
      const destAbs = path.join(targetDir, action.path);
      fs.mkdirSync(path.dirname(destAbs), { recursive: true });
      const args =
        action.method === 'submodule'
          ? ['submodule', 'add', action.repoUrl, action.path]
          : ['clone', '--depth', '1', action.repoUrl, action.path];
      gitRunner(args, targetDir);
      results.push({ ...action, status: 'applied' });
      continue;
    }

    if (action.type === 'symlink') {
      const absLink = path.join(targetDir, action.path);
      fs.mkdirSync(path.dirname(absLink), { recursive: true });
      fs.symlinkSync(action.target, absLink);
      const resolved = path.resolve(path.dirname(absLink), fs.readlinkSync(absLink));
      if (!fs.existsSync(resolved)) {
        throw new Error(`Created symlink ${action.path} -> ${action.target}, but target does not resolve.`);
      }
      results.push({ ...action, status: 'applied' });
      continue;
    }

    if (action.type === 'copy-mini') {
      const destAbs = path.join(targetDir, action.path);
      fs.mkdirSync(path.dirname(destAbs), { recursive: true });
      fs.copyFileSync(action.src, destAbs);
      results.push({ ...action, status: 'applied' });
    }
  }

  return results;
}

/**
 * Update an installed Canon checkout or refresh installed mini skills.
 */
export function updateCanonInstallation(state, packageRoot, { dryRun = false, gitRunner = runGitCommand } = {}) {
  if (state.canon.kind === 'vendor') {
    const useSubmodule = isSubmoduleRegistered(state.targetDir, VENDOR_REL_DIR);
    const command = useSubmodule
      ? ['submodule', 'update', '--remote', VENDOR_REL_DIR]
      : ['-C', VENDOR_REL_DIR, 'pull', '--rebase', '--autostash'];
    if (!dryRun) {
      gitRunner(command, state.targetDir);
    }
    return { kind: useSubmodule ? 'submodule' : 'clone', path: VENDOR_REL_DIR, dryRun };
  }

  if (state.canon.kind === 'self') {
    if (!dryRun) {
      gitRunner(['pull', '--rebase', '--autostash'], state.targetDir);
    }
    return { kind: 'self', path: '.', dryRun };
  }

  if (state.canon.kind === 'mini') {
    const src = path.join(packageRoot, '.agents', 'skills', MINI_SKILL_NAME, 'SKILL.md');
    const content = fs.readFileSync(src, 'utf8');
    const updated = [];
    for (const id of ALL_CLIENT_IDS) {
      const rel = path.posix.join(CLIENT_SPECS[id].miniSkillDir, MINI_SKILL_NAME, 'SKILL.md');
      const abs = path.join(state.targetDir, rel);
      if (!fs.existsSync(abs)) continue;
      if (fs.readFileSync(abs, 'utf8') !== content) {
        if (!dryRun) fs.writeFileSync(abs, content, 'utf8');
        updated.push(rel);
      }
    }
    return { kind: 'mini', updated, dryRun };
  }

  return { kind: 'none', dryRun };
}

function parseSkillFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([a-zA-Z0-9_-]+):\s*(.+)$/);
    if (!pair) continue;
    meta[pair[1]] = pair[2].trim().replace(/^["']|["']$/g, '');
  }
  return meta;
}

/**
 * List bundled Canon skills with their name and description from frontmatter.
 */
export function readBundledSkills(canonRoot) {
  const skillsDir = path.join(canonRoot, '.agents', 'skills');
  if (!fs.existsSync(skillsDir)) return [];

  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const skillPath = path.join(skillsDir, entry.name, 'SKILL.md');
    if (!fs.existsSync(skillPath)) continue;
    const meta = parseSkillFrontmatter(fs.readFileSync(skillPath, 'utf8'));
    skills.push({
      name: meta.name || entry.name,
      description: meta.description || '',
    });
  }

  return skills.sort((a, b) => a.name.localeCompare(b.name));
}
