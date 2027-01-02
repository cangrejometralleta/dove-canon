import fs from 'node:fs';

const FILLER_CODE_WORDS = new Set([
  'data', 'info', 'object', 'obj', 'item', 'value', 'by', 'id', 'with', 'from',
]);

const EMOJI_PATTERN = /\p{Extended_Pictographic}/gu;

function countEmojis(line) {
  const matches = line.match(EMOJI_PATTERN);
  return matches ? matches.length : 0;
}

function splitIdentifierWords(identifier) {
  return identifier
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[_\-\s]+/)
    .filter(Boolean);
}

function detectCaseStyle(identifier) {
  if (identifier.includes('_')) return 'snake_case';
  if (identifier.includes('-')) return 'kebab-case';
  if (/^[A-Z]/.test(identifier)) return 'PascalCase';
  return 'camelCase';
}

function formatIdentifier(words, style) {
  const lower = words.map((word) => word.toLowerCase());
  if (style === 'snake_case') return lower.join('_');
  if (style === 'kebab-case') return lower.join('-');
  const cap = (word) => word.charAt(0).toUpperCase() + word.slice(1);
  if (style === 'PascalCase') return lower.map(cap).join('');
  return lower.map((word, index) => (index === 0 ? word : cap(word))).join('');
}

function trimIdentifierWords(words) {
  const trimmed = words.filter((word, index) => {
    if (index === 0) return true;
    return !FILLER_CODE_WORDS.has(word.toLowerCase());
  });
  const base = trimmed.length >= 2 ? trimmed : words;
  return base.slice(0, 3);
}

/**
 * Convert or evaluate a single code identifier using Verb + Noun + context (<=3 words).
 */
export function convertCodeIdentifier(identifier) {
  const style = detectCaseStyle(identifier);
  const words = splitIdentifierWords(identifier);
  if (words.length <= 3) {
    return {
      kind: 'code',
      style,
      words,
      valid: true,
      output: identifier,
      why: `Already fits ${words.length} word(s) in ${style} (Verb + Noun + context).`,
    };
  }

  const compact = trimIdentifierWords(words);
  const output = formatIdentifier(compact, style);
  return {
    kind: 'code',
    style,
    words,
    valid: false,
    output,
    why: `Trimmed ${words.length} words to ${compact.length} (${compact.join(' + ')}) in ${style}.`,
  };
}

/**
 * Check a string: identifiers against the naming rule, prose against the emoji rule.
 */
export function checkString(input) {
  const trimmed = input.trim();
  if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(trimmed)) return convertCodeIdentifier(trimmed);

  const emojiCount = countEmojis(trimmed);
  return {
    kind: 'prose',
    valid: emojiCount <= 1,
    emojiCount,
    output: trimmed,
    why: emojiCount <= 1 ? 'At most one emoji per line.' : `${emojiCount} emojis (max 1 per line).`,
  };
}

/**
 * Audit a Markdown file for the emoji line limit, outside code fences.
 */
export function auditMarkdownFile(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const findings = [];
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const emojiTotal = countEmojis(line);
    if (emojiTotal > 1) {
      findings.push({ line: i + 1, rule: 'emoji', detail: `${emojiTotal} emojis on one line (max 1)` });
    }
  }

  return { filePath, lineCount: lines.length, findings };
}
