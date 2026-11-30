const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;
const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const SPINNER_INTERVAL_MS = 80;

/**
 * Strip ANSI SGR sequences so visible column alignment stays exact.
 */
export function stripAnsi(text) {
  return String(text).replace(ANSI_PATTERN, '');
}

/**
 * Pad text to a target visible column width regardless of ANSI escapes.
 */
export function padVisible(text, width) {
  const visible = stripAnsi(text).length;
  return visible >= width ? text : text + ' '.repeat(width - visible);
}

/**
 * Detect whether rich color and interactive animations are appropriate.
 */
export function detectColorMode({ plain = false, stream = process.stdout, env = process.env } = {}) {
  if (plain || env.NO_COLOR !== undefined || env.TERM === 'dumb') {
    return 'none';
  }
  if (!stream?.isTTY) {
    return 'none';
  }
  const colorTerm = (env.COLORTERM || '').toLowerCase();
  if (colorTerm.includes('truecolor') || colorTerm.includes('24bit')) {
    return 'truecolor';
  }
  return 'ansi256';
}

/**
 * Build semantic terminal styling helpers for the resolved color mode.
 */
export function createTheme(colorMode) {
  const enabled = colorMode !== 'none';
  const wrap = (code) => (text) => (enabled ? `\x1b[${code}m${text}\x1b[0m` : String(text));

  const accentCode = colorMode === 'truecolor' ? '38;2;205;92;92' : '38;5;167';
  const badgeCode = colorMode === 'truecolor' ? '1;38;2;255;248;240;48;2;128;24;36' : '1;37;41';
  const ivoryCode = colorMode === 'truecolor' ? '38;2;242;236;224' : '38;5;254';
  const mutedCode = colorMode === 'truecolor' ? '38;2;148;152;160' : '38;5;245';
  const okCode = colorMode === 'truecolor' ? '38;2;134;196;148' : '38;5;114';
  const warnCode = colorMode === 'truecolor' ? '38;2;229;184;105' : '38;5;215';
  const errCode = colorMode === 'truecolor' ? '38;2;224;108;117' : '38;5;203';
  const borderCode = colorMode === 'truecolor' ? '38;2;108;62;68' : '38;5;240';

  return {
    colorMode,
    enabled,
    bold: wrap('1'),
    dim: wrap('2'),
    italic: wrap('3'),
    accent: wrap(accentCode),
    badge: wrap(badgeCode),
    ivory: wrap(ivoryCode),
    muted: wrap(mutedCode),
    ok: wrap(okCode),
    warn: wrap(warnCode),
    err: wrap(errCode),
    border: wrap(borderCode),
  };
}

/**
 * Render a rounded Unicode card around already-formatted lines.
 */
export function renderBox(lines, theme, { title = '', minWidth = 0 } = {}) {
  const contentWidth = Math.max(
    minWidth,
    title ? stripAnsi(title).length + 4 : 0,
    ...lines.map((line) => stripAnsi(line).length)
  );
  const innerWidth = contentWidth + 2;

  const top = title
    ? `╭─ ${title} ${'─'.repeat(Math.max(1, innerWidth - stripAnsi(title).length - 3))}╮`
    : `╭${'─'.repeat(innerWidth)}╮`;
  const bottom = `╰${'─'.repeat(innerWidth)}╯`;

  const body = lines.map(
    (line) => `${theme.border('│')} ${padVisible(line, contentWidth)} ${theme.border('│')}`
  );
  return [theme.border(top), ...body, theme.border(bottom)].join('\n');
}

/**
 * Create a lightweight terminal spinner that stays quiet on non-TTY streams.
 */
export function createSpinner(label, theme, stream = process.stdout) {
  const animated = Boolean(stream?.isTTY && theme.enabled);
  let frame = 0;
  let timer = null;

  if (animated) {
    stream.write(`${theme.accent(SPINNER_FRAMES[0])} ${label}`);
    timer = setInterval(() => {
      frame = (frame + 1) % SPINNER_FRAMES.length;
      stream.write(`\r\x1b[2K${theme.accent(SPINNER_FRAMES[frame])} ${label}`);
    }, SPINNER_INTERVAL_MS);
  }

  return {
    succeed(message) {
      if (timer) clearInterval(timer);
      const prefix = animated ? '\r\x1b[2K' : '';
      stream.write(`${prefix}${theme.ok('✔')} ${message}\n`);
    },
    warn(message) {
      if (timer) clearInterval(timer);
      const prefix = animated ? '\r\x1b[2K' : '';
      stream.write(`${prefix}${theme.warn('⚠')} ${message}\n`);
    },
    fail(message) {
      if (timer) clearInterval(timer);
      const prefix = animated ? '\r\x1b[2K' : '';
      stream.write(`${prefix}${theme.err('✖')} ${message}\n`);
    },
  };
}
