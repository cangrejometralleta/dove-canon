/**
 * Domain and layout constants for the Dove CLI.
 */

export const CANON_REPO_URL =
  'https://github.com/cangrejometralleta/dove-canon.git';
export const VENDOR_REL_DIR = 'vendor/dove-canon';
export const MINI_SKILL_NAME = 'cadencia-dove-mini';
export const DOVE_SIGNATURE = 'Low, slow, and here to help.';

/**
 * Supported agent client configurations for full Canon symlinks and mini skill copies.
 * Keep entrance layout aligned with rules/vendor-integration.md.
 */
export const CLIENT_SPECS = {
  claude: {
    id: 'claude',
    label: 'Claude Code',
    detectDirs: ['.claude', 'CLAUDE.md'],
    fullLinks: [
      { link: '.claude/agents', targetFromVendor: '.agents/agents', kind: 'dir' },
      { link: '.claude/skills', targetFromVendor: '.agents/skills', kind: 'dir' },
    ],
    miniSkillDir: '.claude/skills',
  },
  codex: {
    id: 'codex',
    label: 'Codex',
    detectDirs: ['.codex', '.agents'],
    fullLinks: [
      { link: '.codex/agents', targetFromVendor: '.agents/agents', kind: 'dir' },
      { link: '.agents/skills', targetFromVendor: '.agents/skills', kind: 'dir' },
    ],
    miniSkillDir: '.agents/skills',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini / Antigravity',
    detectDirs: ['.gemini', 'GEMINI.md'],
    fullLinks: [
      { link: '.gemini/agents', targetFromVendor: '.agents/agents', kind: 'dir' },
      { link: '.agents/skills', targetFromVendor: '.agents/skills', kind: 'dir' },
    ],
    miniSkillDir: '.gemini/skills',
  },
  copilot: {
    id: 'copilot',
    label: 'GitHub Copilot',
    detectDirs: ['.github/agents', '.github/skills'],
    fullLinks: [
      { link: '.github/agents', targetFromVendor: '.agents/agents', kind: 'dir' },
      { link: '.github/skills', targetFromVendor: '.agents/skills', kind: 'dir' },
    ],
    miniSkillDir: '.github/skills',
  },
};

export const DEFAULT_CLIENTS = ['claude', 'codex'];
export const ALL_CLIENT_IDS = Object.keys(CLIENT_SPECS);
