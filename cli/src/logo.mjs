import { DOVE_ART } from './art.mjs';
import { DOVE_SIGNATURE } from './constants.mjs';
import { padVisible, renderBox, stripAnsi } from './theme.mjs';

const MONO_TRIM_SPACES = 9;
const WIDE_TERMINAL_MIN = 88;
const COMPACT_TERMINAL_MIN = 68;

function trimUniformLeft(lines, count) {
  return lines.map((line) => {
    const leading = line.length - line.trimStart().length;
    return line.slice(Math.min(leading, count));
  });
}

function buildInfoCardLines(version, subtitle, theme) {
  const badge = theme.badge(' DOVE ');
  const versionTag = theme.muted(`v${version}`);
  const pkg = theme.ivory('@cangrejometralleta/dove');
  const rule = theme.border('─────────────────────────────');
  const motto = theme.italic(theme.ivory(`"${DOVE_SIGNATURE}"`));
  const sub = subtitle ? theme.muted(subtitle) : theme.muted('Harness for Person & Agent');

  return [
    `${badge}  ${versionTag}`,
    pkg,
    rule,
    motto,
    sub,
  ];
}

function renderSideBySide(artLines, cardText, theme) {
  const cardLines = cardText.split('\n');
  const artWidth = Math.max(...artLines.map((line) => stripAnsi(line).length));
  const topOffset = Math.max(0, Math.floor((artLines.length - cardLines.length) / 2));
  const totalRows = Math.max(artLines.length, topOffset + cardLines.length);
  const gap = '   ';

  const merged = [];
  for (let i = 0; i < totalRows; i++) {
    const left = padVisible(artLines[i] ?? '', artWidth);
    const cardIdx = i - topOffset;
    const right = cardIdx >= 0 && cardIdx < cardLines.length ? cardLines[cardIdx] : '';
    merged.push(right ? `${left}${gap}${right}` : left.trimEnd());
  }
  return merged.join('\n');
}

function renderPlainBanner(version, subtitle) {
  const bubbleWidth = DOVE_SIGNATURE.length + 2;
  const bubble = [
    ` ${'_'.repeat(bubbleWidth)}`,
    `< ${DOVE_SIGNATURE} >`,
    ` ${'-'.repeat(bubbleWidth)}`,
    '   \\',
    '    \\',
  ];
  const art = trimUniformLeft(DOVE_ART.big.mono, 4);
  const label = `DOVE v${version} — ${subtitle || 'Harness for Person & Agent'}`;
  return [...bubble, ...art, '', label].join('\n');
}

/**
 * Render the Dove CLI header, adapting between truecolor block art and plain ASCII.
 */
export function renderDoveBanner({
  version,
  subtitle = '',
  theme,
  columns = process.stdout.columns || 80,
}) {
  if (!theme.enabled) {
    return renderPlainBanner(version, subtitle);
  }

  const cardText = renderBox(buildInfoCardLines(version, subtitle, theme), theme, {
    minWidth: 30,
  });

  if (theme.colorMode === 'truecolor' && columns >= WIDE_TERMINAL_MIN) {
    const art = trimUniformLeft(DOVE_ART.big.block, 8);
    return renderSideBySide(art, cardText, theme);
  }

  if (theme.colorMode === 'truecolor' && columns >= COMPACT_TERMINAL_MIN) {
    const art = trimUniformLeft(DOVE_ART.medium.block, 5);
    return renderSideBySide(art, cardText, theme);
  }

  const monoArt = trimUniformLeft(DOVE_ART.medium.mono, MONO_TRIM_SPACES).map((line) =>
    theme.ivory(line)
  );
  return `${monoArt.join('\n')}\n\n${cardText}`;
}
