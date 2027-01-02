import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { convertCodeIdentifier } from './text.mjs';

const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.go', '.py', '.java']);
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

function readGitLines(args, cwd) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      .trimEnd()
      .split(/\r?\n/)
      .filter(Boolean);
  } catch {
    return null;
  }
}

/**
 * Assess git working tree growth by area and file count (2-become-1 / change-growth).
 */
export function runGrowthCheck(rootDir) {
  const resolved = path.resolve(rootDir);
  const statusLines = readGitLines(['status', '--short', '-u'], resolved);
  if (statusLines === null) {
    return { isGitRepo: false, state: 'Unclear', files: [], areas: {} };
  }

  const files = statusLines
    .map((line) => line.slice(3).trim())
    .map((entry) => (entry.includes(' -> ') ? entry.split(' -> ').pop() : entry))
    .filter((file) => file && file !== '.handoff.md');

  const areas = {};
  for (const file of files) {
    const area = file.includes('/') ? file.split('/')[0] : 'root';
    if (!areas[area]) areas[area] = [];
    areas[area].push(file);
  }

  const areaCount = Object.keys(areas).length;
  let state = 'Together';
  if (files.length === 0) {
    state = 'Clean';
  } else if (areaCount > 1 && files.length >= 3) {
    state = 'Split';
  } else if (areaCount > 1) {
    state = 'Unclear';
  }

  return {
    isGitRepo: true,
    state,
    promptTriggered: files.length >= 3,
    fileCount: files.length,
    files,
    areas,
  };
}

/**
 * Read .handoff.md and compare it with current git branch and commit (yo-yo-yo / remember-the-day).
 */
export function runHandoffCheck(rootDir) {
  const resolved = path.resolve(rootDir);
  const handoffPath = path.join(resolved, '.handoff.md');
  const exists = fs.existsSync(handoffPath);

  const branchLines = readGitLines(['rev-parse', '--abbrev-ref', 'HEAD'], resolved);
  const logLines = readGitLines(['log', '-1', '--oneline'], resolved);
  const statusLines = readGitLines(['status', '--short'], resolved);

  const fields = {};
  if (exists) {
    for (const line of fs.readFileSync(handoffPath, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\*\*([^*]+)\*\*\s+[—-]\s+(.+)$/);
      if (match) {
        fields[match[1].trim()] = match[2].trim();
      }
    }
  }

  return {
    exists,
    path: handoffPath,
    fields,
    git: {
      branch: branchLines ? branchLines[0] : null,
      head: logLines ? logLines[0] : null,
      dirtyCount: statusLines ? statusLines.length : null,
    },
  };
}

/**
 * Audit a source code file against like-to-move-it naming and emoji rules.
 */
export function auditCodeFile(filePath) {
  const ext = path.extname(filePath);
  if (!CODE_EXTENSIONS.has(ext)) {
    return { supported: false, findings: [] };
  }

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const findings = [];
  const declPatterns = [
    /\bfunction\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/,
    /\bfunc\s+(?:\([^)]*\)\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/,
    /\bdef\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/,
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed.startsWith('//') && !trimmed.startsWith('#') && !trimmed.startsWith('*')) {
      const codeOnly = line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '');
      if (EMOJI_PATTERN.test(codeOnly)) {
        findings.push({ line: i + 1, rule: 'emoji', detail: 'Emoji found outside string/comment' });
      }
    }

    for (const pat of declPatterns) {
      const m = line.match(pat);
      if (!m) continue;
      const check = convertCodeIdentifier(m[1]);
      if (!check.valid) {
        findings.push({
          line: i + 1,
          rule: 'naming',
          detail: `${m[1]} (${check.words.length} words) -> suggest ${check.output}`,
        });
      }
    }
  }

  return { supported: true, findings };
}

/**
 * Verify translation pair links for Markdown files per rules/translations.md.
 */
export function auditTranslationPair(filePath) {
  const resolved = path.resolve(filePath);
  const dir = path.dirname(resolved);
  const base = path.basename(resolved);
  if (!base.endsWith('.md')) return null;

  const isSpanish = base.endsWith('.es.md');
  const pairBase = isSpanish
    ? `${base.slice(0, -'.es.md'.length)}.md`
    : `${base.slice(0, -'.md'.length)}.es.md`;
  const pairPath = path.join(dir, pairBase);
  const hasPairFile = fs.existsSync(pairPath);

  if (!hasPairFile) return null;

  const head = fs.readFileSync(resolved, 'utf8').split(/\r?\n/).slice(0, 40).join('\n');
  const linksPair = head.includes(pairBase);
  return { pairBase, linksPair };
}
