import fs from 'node:fs';
import path from 'node:path';
import { inspectProjectState } from '../canon.mjs';
import { auditMarkdownFile, runDeLaCaseOnString } from './delacase.mjs';
import { runDirrtyCheck } from './dirrty.mjs';
import {
  auditCodeFile,
  auditTranslationPair,
  runGrowthCheck,
  runHandoffCheck,
  runStoriesTriage,
} from './workspace.mjs';

/**
 * Classify a target argument as directory, file, or string.
 */
export function classifyTarget(target, cwd, { forceText = false } = {}) {
  if (forceText || !target) {
    return { kind: target ? 'string' : 'directory', value: target || cwd };
  }

  const candidate = path.resolve(cwd, target);
  if (fs.existsSync(candidate)) {
    const stat = fs.lstatSync(candidate);
    if (stat.isDirectory()) return { kind: 'directory', value: candidate };
    if (stat.isFile()) return { kind: 'file', value: candidate };
  }

  return { kind: 'string', value: target };
}

/**
 * Run all contextually applicable Dove Canon skills for a string, file, or directory.
 */
export function runContextualCheck(target, cwd, { forceText = false, env = process.env } = {}) {
  const classified = classifyTarget(target, cwd, { forceText });

  if (classified.kind === 'string') {
    const delacase = runDeLaCaseOnString(classified.value);
    return {
      kind: 'string',
      input: classified.value,
      skillsApplied: ['de-la-case', 'emoji'],
      delacase,
    };
  }

  if (classified.kind === 'file') {
    const ext = path.extname(classified.value);
    const dirrty = runDirrtyCheck(classified.value, { env });
    if (ext === '.md') {
      const markdown = auditMarkdownFile(classified.value);
      const translation = auditTranslationPair(classified.value);
      const skillsApplied = ['de-la-case', 'dirrty', 'emoji'];
      if (translation) skillsApplied.push('translations');
      return {
        kind: 'file',
        fileType: 'markdown',
        path: classified.value,
        skillsApplied,
        markdown,
        translation,
        dirrty,
      };
    }

    const code = auditCodeFile(classified.value);
    const skillsApplied = code.supported ? ['like-to-move-it', 'dirrty'] : ['dirrty'];
    return {
      kind: 'file',
      fileType: code.supported ? 'code' : 'text',
      path: classified.value,
      skillsApplied,
      code,
      dirrty,
    };
  }

  const state = inspectProjectState(classified.value);
  const dirrty = runDirrtyCheck(classified.value, { env });
  const growth = state.isGitRepo ? runGrowthCheck(classified.value) : null;
  const stories = fs.existsSync(path.join(classified.value, 'STORY.md'))
    ? runStoriesTriage(classified.value)
    : null;
  const handoff = state.hasHandoff ? runHandoffCheck(classified.value) : null;

  const skillsApplied = ['joining-you', 'dirrty'];
  if (growth) skillsApplied.push('2-become-1');
  if (stories) skillsApplied.push('stories-mini');
  if (handoff) skillsApplied.push('yo-yo-yo');

  return {
    kind: 'directory',
    path: classified.value,
    skillsApplied,
    state,
    dirrty,
    growth,
    stories,
    handoff,
  };
}
