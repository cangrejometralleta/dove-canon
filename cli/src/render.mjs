import path from 'node:path';
import { ALL_CLIENT_IDS, MINI_SKILL_NAME } from './constants.mjs';
import { padVisible, renderBox } from './theme.mjs';

function formatCanonLabel(canon, theme) {
  if (canon.kind === 'self') return theme.ok('Canon checkout (root)');
  if (canon.kind === 'vendor') return theme.ok('vendor/dove-canon');
  if (canon.kind === 'mini') return theme.warn(`${MINI_SKILL_NAME} only`);
  return theme.muted('not installed');
}

function formatLinkStatus(entry, theme) {
  if (entry.status === 'linked') return theme.ok('✔ linked');
  if (entry.status === 'missing') return theme.muted('○ missing');
  if (entry.status === 'collision') return theme.warn('⚠ collision');
  return theme.err('✖ broken');
}

/**
 * Render workspace status card and client entrances box.
 */
export function renderStatusOutput(state, theme) {
  const summary = [
    `${padVisible(theme.muted('Directory'), 16)} ${theme.ivory(state.targetDir)}`,
    `${padVisible(theme.muted('Canon'), 16)} ${formatCanonLabel(state.canon, theme)}`,
    `${padVisible(theme.muted('Skills'), 16)} ${theme.ivory(String(state.skillCount || '—'))}`,
    `${padVisible(theme.muted('Handoff'), 16)} ${state.hasHandoff ? theme.ok('present (.handoff.md)') : theme.muted('none')}`,
  ];

  const clientLines = [];
  for (const id of ALL_CLIENT_IDS) {
    const client = state.clients[id];
    const header = `${padVisible(theme.bold(client.label), 24)} ${client.detected ? theme.muted('detected') : theme.dim('not present')}`;
    clientLines.push(header);
    for (const link of client.links) {
      const targetText = link.target ? theme.muted(` -> ${link.target}`) : '';
      clientLines.push(`  ${padVisible(link.link, 22)} ${formatLinkStatus(link, theme)}${targetText}`);
    }
    if (client.hasMini && state.canon.kind === 'mini') {
      clientLines.push(`  ${padVisible(`${id}:mini`, 22)} ${theme.ok('✔ cadencia-dove-mini')}`);
    }
  }

  return [
    renderBox(summary, theme, { title: theme.accent('Canon State') }),
    '',
    renderBox(clientLines, theme, { title: theme.accent('Client Entrances') }),
  ].join('\n');
}

/**
 * Render DeLaCase output for a string or Markdown audit.
 */
export function renderDeLaCaseOutput(result, theme) {
  if (result.filePath) {
    const lines = result.findings.length === 0
      ? [`${theme.ok('✔')} No DeLaCase or Emoji issues across ${result.lineCount} lines.`]
      : result.findings.slice(0, 12).map(
          (item) => `${theme.warn('⚠')} L${item.line} [${item.rule}] ${item.detail}`
        );
    if (result.findings.length > 12) {
      lines.push(theme.muted(`...and ${result.findings.length - 12} more finding(s)`));
    }
    return renderBox(lines, theme, {
      title: theme.accent(`DeLaCase · ${path.basename(result.filePath)}`),
    });
  }

  const badge = result.valid ? theme.ok('✔') : theme.warn('⚠');
  const lines = [
    `${badge} ${padVisible(theme.muted('Input Kind'), 14)} ${theme.ivory(result.kind)}`,
    `  ${padVisible(theme.muted('Output'), 14)} ${theme.ivory(result.output)}`,
    `  ${padVisible(theme.muted('Why'), 14)} ${theme.muted(result.why)}`,
  ];
  if (result.emojiCount > 1) {
    lines.push(`${theme.warn('⚠')} ${padVisible(theme.muted('Emoji Rule'), 14)} ${result.emojiCount} emojis (max 1 per line)`);
  }
  return renderBox(lines, theme, { title: theme.accent('DeLaCase') });
}

/**
 * Render Dirrty / Unbrand scan report.
 */
export function renderDirrtyOutput(report, theme) {
  const lines = [
    `${padVisible(theme.muted('Scanned'), 16)} ${theme.ivory(`${report.filesScanned} file(s)`)}`,
    `${padVisible(theme.muted('Trailers'), 16)} ${
      report.trailerHits.length === 0
        ? theme.ok('0 attribution marks')
        : theme.warn(`${report.trailerHits.length} attribution mark(s)`)
    }`,
  ];

  for (const hit of report.trailerHits.slice(0, 8)) {
    lines.push(`  ${theme.warn('⚠')} ${hit.file}:${hit.line} — ${hit.label}`);
  }

  if (report.shape?.hasAgentsDir) {
    lines.push(
      `${padVisible(theme.muted('.agents strays'), 16)} ${
        report.shape.strays.length === 0
          ? theme.ok('none')
          : theme.warn(report.shape.strays.join(', '))
      }`
    );
    const broken = report.shape.entrances.filter((e) => e.state === 'broken' || e.state === 'copy');
    lines.push(
      `${padVisible(theme.muted('Entrances'), 16)} ${
        broken.length === 0
          ? theme.ok('shape clean')
          : theme.warn(broken.map((e) => `${e.path} (${e.state})`).join(', '))
      }`
    );
  }

  if (report.secretReport) {
    const { matches, files } = report.secretReport;
    const status = matches === 0 ? theme.ok('0 matches') : theme.err(`${matches} match(es) in ${files} file(s)`);
    lines.push(`${padVisible(theme.muted('PURGE_VALUE'), 16)} ${status}`);
  }

  return renderBox(lines, theme, { title: theme.accent('Dirrty / Unbrand') });
}

/**
 * Render Stories Mini triage list.
 */
export function renderStoriesOutput(report, theme) {
  if (!report.hasIndex) {
    return renderBox([theme.muted('No STORY.md found in this directory.')], theme, {
      title: theme.accent('Stories Mini'),
    });
  }

  const countNote = report.declaredCount !== null
    ? `${report.declaredCount} declared · ${report.diskCount} file(s) in stories/`
    : `${report.stories.length} indexed · ${report.diskCount} file(s) in stories/`;

  const lines = [theme.muted(countNote)];
  for (const story of report.stories) {
    const icon =
      story.status === 'READY'
        ? theme.ok('●')
        : story.status === 'SPECULATIVE'
          ? theme.accent('○')
          : theme.warn('◐');
    const size = story.lineCount ? theme.muted(` (${story.lineCount}L)`) : '';
    lines.push(`${icon} ${padVisible(story.status, 12)} ${theme.ivory(story.title)}${size}`);
  }
  if (report.nextCandidate) {
    lines.push('');
    lines.push(`${theme.muted('Next candidate:')} ${theme.ivory(report.nextCandidate.path)}`);
  }

  return renderBox(lines, theme, { title: theme.accent('Stories Mini') });
}

/**
 * Render 2-Become-1 change growth summary.
 */
export function renderGrowthOutput(report, theme) {
  if (!report.isGitRepo) {
    return renderBox([theme.muted('Not a Git working tree.')], theme, {
      title: theme.accent('2 Become 1 · Growth'),
    });
  }

  const badge =
    report.state === 'Clean' || report.state === 'Together'
      ? theme.ok(report.state)
      : theme.warn(report.state);
  const lines = [
    `${padVisible(theme.muted('Growth State'), 16)} ${badge}`,
    `${padVisible(theme.muted('Touched Files'), 16)} ${theme.ivory(String(report.fileCount))}${report.promptTriggered ? theme.warn(' (>= 3 growth check)') : ''}`,
  ];

  for (const [area, paths] of Object.entries(report.areas)) {
    lines.push(`  ${padVisible(theme.accent(area), 14)} ${theme.muted(paths.join(', '))}`);
  }

  return renderBox(lines, theme, { title: theme.accent('2 Become 1 · Growth') });
}

function truncateNote(text, max = 76) {
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

/**
 * Render YoYoYo / RememberTheDay continuity summary.
 */
export function renderHandoffOutput(report, theme) {
  const lines = [];
  if (!report.exists) {
    lines.push(theme.muted('No .handoff.md present at root.'));
  } else {
    for (const key of ['Intent', 'Done', 'Open', 'State', 'Transfer', 'Next']) {
      if (report.fields[key]) {
        lines.push(`${padVisible(theme.muted(key), 12)} ${theme.ivory(truncateNote(report.fields[key]))}`);
      }
    }
  }
  if (report.git.branch) {
    lines.push(`${padVisible(theme.muted('Git Live'), 12)} ${theme.accent(report.git.branch)} · ${theme.muted(truncateNote(report.git.head || '', 52))} (${report.git.dirtyCount} dirty)`);
  }

  return renderBox(lines, theme, { title: theme.accent('YoYoYo · Continuity') });
}

function wrapPathList(paths, maxWidth = 72) {
  const lines = [];
  let current = '';
  for (const item of paths) {
    const next = current ? `${current}, ${item}` : item;
    if (next.length > maxWidth && current) {
      lines.push(current);
      current = item;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Render PushIt plan (branch, gates, feature groups, validations, publish target).
 */
export function renderPushPlanOutput(plan, theme) {
  if (!plan.isGitRepo) {
    return renderBox([theme.muted('Not a Git working tree.')], theme, {
      title: theme.accent('PushIt'),
    });
  }

  if (plan.entries.length === 0) {
    return renderBox(
      [
        `${padVisible(theme.muted('Branch'), 16)} ${theme.ivory(plan.branch)}`,
        `${padVisible(theme.muted('Status'), 16)} ${theme.ok('clean · nothing to commit')}`,
      ],
      theme,
      { title: theme.accent('PushIt') }
    );
  }

  const gateLines = [
    `${padVisible(theme.muted('Branch'), 16)} ${theme.ivory(plan.branch)} ${theme.muted(plan.upstream ? `-> ${plan.upstream}` : '(no upstream)')}`,
    `${padVisible(theme.muted('Credentials'), 16)} ${
      plan.credentialWarnings.length === 0
        ? theme.ok('✔ clear')
        : theme.warn(`⚠ ${plan.credentialWarnings.length} warning(s)`)
    }`,
    `${padVisible(theme.muted('Attribution'), 16)} ${
      plan.attributionHits.length === 0
        ? theme.ok('✔ clean')
        : theme.warn(`⚠ ${plan.attributionHits.length} mark(s)`)
    }`,
    `${padVisible(theme.muted('Validations'), 16)} ${
      plan.validations.length > 0
        ? theme.ivory(plan.validations.map((v) => v.label).join(', '))
        : theme.muted('none detected')
    }`,
    `${padVisible(theme.muted('Publish'), 16)} ${theme.muted(plan.publish.detail)}`,
  ];

  for (const warn of plan.credentialWarnings.slice(0, 5)) {
    gateLines.push(`  ${theme.warn('⚠')} possible credential at ${warn.file}:${warn.line}`);
  }
  for (const hit of plan.attributionHits.slice(0, 5)) {
    gateLines.push(`  ${theme.warn('⚠')} ${hit.label} at ${hit.file}:${hit.line}`);
  }

  const groupLines = [];
  plan.groups.forEach((group, idx) => {
    groupLines.push(`${theme.accent(`Commit ${idx + 1}`)} ${theme.ivory(group.area)} — ${theme.muted(group.defaultMessage)}`);
    for (const wrapped of wrapPathList(group.paths)) {
      groupLines.push(`  ${theme.muted(wrapped)}`);
    }
  });

  return [
    renderBox(gateLines, theme, { title: theme.accent('PushIt · Gates') }),
    '',
    renderBox(groupLines, theme, { title: theme.accent('Feature Groups') }),
  ].join('\n');
}

/**
 * Render contextual check bundle (string, file, or directory).
 */
export function renderContextualCheckOutput(bundle, theme) {
  const header = renderBox(
    [
      `${padVisible(theme.muted('Target Kind'), 16)} ${theme.ivory(bundle.kind)}${bundle.fileType ? ` (${bundle.fileType})` : ''}`,
      `${padVisible(theme.muted('Skills Applied'), 16)} ${theme.accent(bundle.skillsApplied.join(', '))}`,
    ],
    theme,
    { title: theme.accent('Contextual Check') }
  );

  const sections = [header];

  if (bundle.kind === 'string') {
    sections.push(renderDeLaCaseOutput(bundle.delacase, theme));
  } else if (bundle.kind === 'file') {
    if (bundle.markdown) {
      sections.push(renderDeLaCaseOutput(bundle.markdown, theme));
    }
    if (bundle.translation) {
      const pairOk = bundle.translation.linksPair
        ? theme.ok(`✔ links pair (${bundle.translation.pairBase})`)
        : theme.warn(`⚠ missing link to ${bundle.translation.pairBase} near top`);
      sections.push(renderBox([pairOk], theme, { title: theme.accent('Translations') }));
    }
    if (bundle.code?.supported) {
      const codeLines = bundle.code.findings.length === 0
        ? [`${theme.ok('✔')} Naming & emoji checks clean.`]
        : bundle.code.findings.map((f) => `${theme.warn('⚠')} L${f.line} [${f.rule}] ${f.detail}`);
      sections.push(renderBox(codeLines, theme, { title: theme.accent('Like to Move It') }));
    }
    sections.push(renderDirrtyOutput(bundle.dirrty, theme));
  } else {
    sections.push(renderStatusOutput(bundle.state, theme));
    sections.push(renderDirrtyOutput(bundle.dirrty, theme));
    if (bundle.growth) sections.push(renderGrowthOutput(bundle.growth, theme));
    if (bundle.stories) sections.push(renderStoriesOutput(bundle.stories, theme));
    if (bundle.handoff) sections.push(renderHandoffOutput(bundle.handoff, theme));
  }

  return sections.join('\n\n');
}
