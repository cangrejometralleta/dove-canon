import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runDirrtyCheck } from './dirrty.mjs';

const CREDENTIAL_PATTERNS = [
  /(?:password|passwd|secret|api_?key|token|auth_token|private_key)\s*[:=]\s*["']?([^\s"']{6,})/i,
  /Authorization\s*:\s*Bearer\s+([^\s"']{6,})/i,
];

const PLACEHOLDER_PATTERN = /^(changeme|example|dummy|test|xxx+|<[^>]+>|replace-with-.*|\{\{[^}]+\}\})$/i;

function runGit(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function tryGit(args, cwd) {
  try {
    return runGit(args, cwd);
  } catch {
    return null;
  }
}

function parsePorcelainStatus(output) {
  const entries = [];
  for (const line of output.split(/\r?\n/)) {
    if (!line || line.startsWith('##')) continue;
    const xy = line.slice(0, 2);
    const rawPath = line.slice(3).trim();
    const filePath = rawPath.includes(' -> ') ? rawPath.split(' -> ').pop() : rawPath;
    if (!filePath || filePath === '.handoff.md') continue;
    entries.push({ xy, path: filePath, untracked: xy === '??' });
  }
  return entries;
}

function groupFeatureAreas(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const area = entry.path.includes('/') ? entry.path.split('/')[0] : 'root';
    if (!groups.has(area)) {
      groups.set(area, []);
    }
    groups.get(area).push(entry);
  }

  return [...groups.entries()].map(([area, files]) => ({
    area,
    paths: files.map((item) => item.path),
    defaultMessage:
      area === 'root'
        ? `Update root files (${files.map((f) => f.path).join(', ')})`
        : `Update ${area} (${files.length} file${files.length === 1 ? '' : 's'})`,
  }));
}

function scanPlaintextCredentials(rootDir, entries) {
  const warnings = [];
  for (const entry of entries) {
    const abs = path.join(rootDir, entry.path);
    if (!fs.existsSync(abs) || !fs.lstatSync(abs).isFile()) continue;
    const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const regex of CREDENTIAL_PATTERNS) {
        const match = line.match(regex);
        if (!match) continue;
        const candidate = match[1];
        if (!PLACEHOLDER_PATTERN.test(candidate)) {
          warnings.push({ file: entry.path, line: i + 1 });
        }
      }
    }
  }
  return warnings;
}

function scanAttributionMarks(rootDir, entries) {
  const hits = [];
  for (const entry of entries) {
    const abs = path.join(rootDir, entry.path);
    if (!fs.existsSync(abs)) continue;
    const report = runDirrtyCheck(abs);
    for (const hit of report.trailerHits) {
      hits.push({ file: entry.path, line: hit.line, label: hit.label });
    }
  }
  return hits;
}

function detectValidations(rootDir, entries) {
  const commands = [];
  const hasCliChange = entries.some(
    (entry) => entry.path.startsWith('cli/') || entry.path === 'package.json'
  );
  if (hasCliChange && fs.existsSync(path.join(rootDir, 'cli', 'build.sh'))) {
    commands.push({ label: './cli/build.sh', cmd: 'bash', args: ['./cli/build.sh'] });
  }
  if (fs.existsSync(path.join(rootDir, 'build.sh'))) {
    commands.push({ label: './build.sh', cmd: 'bash', args: ['./build.sh'] });
  }
  return commands;
}

function detectPublishTarget(rootDir, branch) {
  const workflowsDir = path.join(rootDir, '.github', 'workflows');
  if (fs.existsSync(workflowsDir)) {
    const files = fs.readdirSync(workflowsDir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
    if (files.length > 0) {
      return { kind: 'push-triggered', detail: `GitHub workflow (${files.join(', ')})` };
    }
  }

  const pkgPath = path.join(rootDir, 'package.json');
  const agentsPath = path.join(rootDir, 'AGENTS.md');
  if (fs.existsSync(pkgPath) || fs.existsSync(agentsPath)) {
    return {
      kind: 'source-installed',
      detail: `Source-installed from ${branch || 'HEAD'} (git / npx)`,
    };
  }

  return { kind: 'none', detail: 'No deploy target configured' };
}

/**
 * Inspect local Git state, safety gates, feature groups, and publish target for push-it-to-the-limit.
 */
export function inspectPushPlan(rootDir) {
  const resolved = path.resolve(rootDir);
  const statusRaw = tryGit(['status', '--branch', '--short', '-u'], resolved);
  if (statusRaw === null) {
    return { isGitRepo: false };
  }

  const branchLine = statusRaw.split(/\r?\n/)[0] || '';
  const branch = tryGit(['rev-parse', '--abbrev-ref', 'HEAD'], resolved)?.trim() || 'HEAD';
  const upstream = tryGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], resolved)?.trim() || null;
  const recentLog = (tryGit(['log', '-5', '--oneline'], resolved) || '').trim().split(/\r?\n/).filter(Boolean);

  const entries = parsePorcelainStatus(statusRaw);
  const groups = groupFeatureAreas(entries);
  const credentialWarnings = scanPlaintextCredentials(resolved, entries);
  const attributionHits = scanAttributionMarks(resolved, entries);
  const validations = detectValidations(resolved, entries);
  const publish = detectPublishTarget(resolved, branch);

  return {
    isGitRepo: true,
    rootDir: resolved,
    branch,
    branchLine,
    upstream,
    recentLog,
    entries,
    groups,
    credentialWarnings,
    attributionHits,
    validations,
    publish,
  };
}

/**
 * Validate, commit each feature group, and push when upstream exists.
 */
export function executePushPlan(plan, { messages = {}, gitRunner = runGit, execRunner = execFileSync } = {}) {
  if (!plan.isGitRepo) {
    throw new Error('Not a Git working tree.');
  }
  if (plan.entries.length === 0) {
    throw new Error('Nothing changed to commit.');
  }
  if (plan.credentialWarnings.length > 0) {
    const first = plan.credentialWarnings[0];
    throw new Error(`Possible credential at ${first.file}:${first.line}; resolve before committing.`);
  }
  if (plan.attributionHits.length > 0) {
    const first = plan.attributionHits[0];
    throw new Error(`Vendor attribution mark at ${first.file}:${first.line}; remove before committing.`);
  }
  if (!plan.upstream) {
    throw new Error(`Branch "${plan.branch}" has no upstream; push manually or set upstream first.`);
  }

  for (const check of plan.validations) {
    execRunner(check.cmd, check.args, { cwd: plan.rootDir, stdio: ['ignore', 'pipe', 'pipe'] });
  }

  const commits = [];
  for (const group of plan.groups) {
    const message = (messages[group.area] || messages.default || group.defaultMessage).trim();
    gitRunner(['add', '--', ...group.paths], plan.rootDir);
    gitRunner(['commit', '-m', message], plan.rootDir);
    const sha = gitRunner(['rev-parse', '--short', 'HEAD'], plan.rootDir).trim();
    commits.push({ sha, message, area: group.area });
  }

  gitRunner(['push'], plan.rootDir);

  return {
    upstream: plan.upstream,
    commits,
    publish: plan.publish,
  };
}
