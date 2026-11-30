import fs from 'node:fs';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'for', 'nor', 'so', 'yet',
  'in', 'on', 'at', 'to', 'from', 'by', 'of', 'with', 'as', 'into',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'your', 'my', 'our',
  'it', 'its', 'this', 'that', 'these', 'those', 'without', 'until',
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'pero',
  'de', 'del', 'al', 'en', 'con', 'por', 'para', 'sin', 'sobre', 'entre',
  'es', 'son', 'fue', 'ser', 'su', 'sus', 'tu', 'tus', 'mi', 'mis',
]);

const FILLER_CODE_WORDS = new Set([
  'data', 'info', 'object', 'obj', 'item', 'value', 'by', 'id', 'with', 'from',
]);

const ACRONYMS = new Set([
  'API', 'CLI', 'CPU', 'CSS', 'DTO', 'EOF', 'ENV', 'FSM', 'GIT', 'HTML',
  'HTTP', 'HTTPS', 'ID', 'IO', 'JSON', 'LCP', 'LLM', 'MD', 'MIT', 'NPM',
  'OS', 'PR', 'QA', 'REST', 'RGB', 'RGBA', 'SDK', 'SQL', 'SSH', 'TTY',
  'UI', 'URI', 'URL', 'UTF', 'UUID', 'YAML',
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

function splitProsePassages(line) {
  // Strip inline code and markdown links target URLs so paths/identifiers don't spend budget.
  const sanitized = line
    .replace(/`[^`]*`/g, 'code')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  const passages = [];
  let current = '';
  let sentenceStart = true;

  for (let i = 0; i < sanitized.length; i++) {
    const ch = sanitized[i];
    const prev = sanitized[i - 1] || '';
    const next = sanitized[i + 1] || '';

    const isInternalPunct = /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next);
    const isSentenceEnd = (ch === '.' || ch === '!' || ch === '?') && !isInternalPunct;
    const isClauseBreak = (ch === ',' || ch === ';' || ch === ':') && !isInternalPunct;

    if (isSentenceEnd || isClauseBreak) {
      if (current.trim()) {
        passages.push({ text: current.trim(), sentenceStart });
      }
      current = '';
      sentenceStart = isSentenceEnd;
      continue;
    }

    current += ch;
  }

  if (current.trim()) {
    passages.push({ text: current.trim(), sentenceStart });
  }
  return passages;
}

function isCapitalizedWord(word) {
  const clean = word.replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+$/g, '');
  if (!clean || clean.length < 2) return false;
  if (ACRONYMS.has(clean.toUpperCase()) && clean === clean.toUpperCase()) return false;
  const first = clean[0];
  return first === first.toUpperCase() && first !== first.toLowerCase();
}

function applyDeLaCaseToPassage(passageText, sentenceStart) {
  const tokens = passageText.split(/\s+/).filter(Boolean);
  const candidates = [];

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const clean = raw.replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+$/g, '');
    if (!clean) continue;
    if (i === 0 && sentenceStart) continue;
    if (ACRONYMS.has(clean.toUpperCase()) && clean === clean.toUpperCase()) continue;
    if (!STOPWORDS.has(clean.toLowerCase())) {
      candidates.push(i);
    }
  }

  // Pick up to 3 evenly spaced content words (start, middle, end) when more exist.
  let chosen = new Set();
  if (candidates.length <= 3) {
    chosen = new Set(candidates);
  } else {
    chosen = new Set([
      candidates[0],
      candidates[Math.floor(candidates.length / 2)],
      candidates[candidates.length - 1],
    ]);
  }

  const converted = tokens.map((token, index) => {
    if (index === 0 && sentenceStart) {
      return token.charAt(0).toUpperCase() + token.slice(1);
    }
    if (chosen.has(index)) {
      return token.replace(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ])/, (m) => m.toUpperCase());
    }
    return token;
  });

  const highlighted = [...chosen].map((idx) =>
    tokens[idx].replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+$/g, '')
  );
  return { text: converted.join(' '), highlighted };
}

/**
 * Inspect a prose line or convert unstyled lowercase prose to a DeLaCase suggestion.
 */
export function evaluateProseLine(text) {
  const passages = splitProsePassages(text);
  const issues = [];
  let emphasisTotal = 0;

  for (const passage of passages) {
    const words = passage.text.split(/\s+/).filter(Boolean);
    const capitalized = [];
    for (let i = 0; i < words.length; i++) {
      if (i === 0 && passage.sentenceStart) continue;
      if (isCapitalizedWord(words[i])) {
        capitalized.push(words[i]);
      }
    }
    emphasisTotal += capitalized.length;
    if (capitalized.length > 3) {
      issues.push({
        passage: passage.text,
        count: capitalized.length,
        words: capitalized,
      });
    }
  }

  const emojis = countEmojis(text);
  if (issues.length > 0) {
    return {
      kind: 'prose',
      valid: false,
      issues,
      emojiCount: emojis,
      output: text,
      why: `Passage exceeds 3 emphasis capitals (${issues[0].count}: ${issues[0].words.join(', ')}).`,
    };
  }

  if (emphasisTotal === 0 && text.trim().split(/\s+/).length >= 2) {
    const rebuilt = [];
    const highlighted = [];
    for (const passage of passages) {
      const res = applyDeLaCaseToPassage(passage.text, passage.sentenceStart);
      rebuilt.push(res.text);
      highlighted.push(...res.highlighted);
    }
    const suggestion = rebuilt.join(', ');
    return {
      kind: 'prose',
      valid: true,
      converted: true,
      issues: [],
      emojiCount: emojis,
      output: suggestion,
      why:
        highlighted.length > 0
          ? `Marks ${highlighted.join(', ')} within the <=3 emphasis budget per passage.`
          : 'Keeps ordinary capitalization; no extra emphasis needed.',
    };
  }

  return {
    kind: 'prose',
    valid: true,
    converted: false,
    issues: [],
    emojiCount: emojis,
    output: text,
    why: `Respects <=3 emphasis capitals per passage (${emphasisTotal} total).`,
  };
}

/**
 * Apply DeLaCase skill to an arbitrary string (code identifier or prose).
 */
export function runDeLaCaseOnString(input) {
  const trimmed = input.trim();
  const isIdentifier = /^[A-Za-z_][A-Za-z0-9_-]*$/.test(trimmed);
  return isIdentifier ? convertCodeIdentifier(trimmed) : evaluateProseLine(trimmed);
}

/**
 * Audit a Markdown file for DeLaCase passage budgets and Emoji line limits.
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

    const stripped = line.trim();
    if (!stripped || stripped.startsWith('#') || stripped.startsWith('|') || stripped.startsWith('---')) {
      continue;
    }

    const cleanProse = stripped.replace(/^[-*>]\s+/, '');
    const evaluation = evaluateProseLine(cleanProse);
    for (const issue of evaluation.issues) {
      findings.push({
        line: i + 1,
        rule: 'de-la-case',
        detail: `${issue.count} emphasis capitals in passage ("${issue.words.join(', ')}")`,
      });
    }
  }

  return { filePath, lineCount: lines.length, findings };
}
