import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import {
  applyInstallActions,
  inspectProjectState,
  planInstallActions,
  readBundledSkills,
  resolveTargetClients,
  updateCanonInstallation,
} from './canon.mjs';
import { ALL_CLIENT_IDS, MINI_SKILL_NAME } from './constants.mjs';
import { renderDoveBanner } from './logo.mjs';
import { runContextualCheck } from './ops/check.mjs';
import { auditMarkdownFile, runDeLaCaseOnString } from './ops/delacase.mjs';
import { runDirrtyCheck } from './ops/dirrty.mjs';
import { executePushPlan, inspectPushPlan } from './ops/push.mjs';
import { runGrowthCheck, runHandoffCheck, runStoriesTriage } from './ops/workspace.mjs';
import {
  renderContextualCheckOutput,
  renderDeLaCaseOutput,
  renderDirrtyOutput,
  renderGrowthOutput,
  renderHandoffOutput,
  renderPushPlanOutput,
  renderStatusOutput,
  renderStoriesOutput,
} from './render.mjs';
import { createSpinner, createTheme, detectColorMode, padVisible, renderBox } from './theme.mjs';

function readPackageVersion(packageRoot) {
  const pkgPath = path.join(packageRoot, 'package.json');
  try {
    return JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function parseCliInput(argv) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    strict: false,
    options: {
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
      plain: { type: 'boolean' },
      'no-logo': { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      full: { type: 'boolean' },
      mini: { type: 'boolean' },
      text: { type: 'string', short: 't' },
      message: { type: 'string', short: 'm' },
      client: { type: 'string', short: 'c' },
      dir: { type: 'string', short: 'd' },
    },
  });
}

// Greetings that call yo-yo-yo through the Dove agent: `hey dove`, `yo dove`, `sup dove`.
const GREETING_COMMANDS = new Set(['yo', 'hey', 'hi', 'sup']);
const HANDOFF_COMMANDS = new Set(['handoff', 'yo-yo-yo', ...GREETING_COMMANDS]);

function printBanner(ctx, subtitle) {
  if (ctx.noLogo) return;
  const banner = renderDoveBanner({
    version: ctx.version,
    subtitle,
    theme: ctx.theme,
    columns: ctx.stdout.columns || 80,
  });
  ctx.stdout.write(`${banner}\n\n`);
}

function printHelp(ctx) {
  const { theme, stdout } = ctx;
  printBanner(ctx, 'Installer & contextual Canon CLI');

  const commands = [
    `${padVisible(theme.ivory('dove init / join'), 26)} ${theme.muted('Wire Dove Canon or mini skill into a project')}`,
    `${padVisible(theme.ivory('dove status'), 26)} ${theme.muted('Inspect Canon source, client links, and collisions')}`,
    `${padVisible(theme.ivory('dove update'), 26)} ${theme.muted('Update vendor/dove-canon or refresh mini skill')}`,
    `${padVisible(theme.ivory('dove skills'), 26)} ${theme.muted('List bundled Canon skills')}`,
    `${padVisible(theme.ivory('dove check <target>'), 26)} ${theme.muted('Run matching skills on a string, file, or directory')}`,
    `${padVisible(theme.ivory('dove delacase <str|file>'), 26)} ${theme.muted('Convert identifier/prose or audit Markdown passages')}`,
    `${padVisible(theme.ivory('dove dirrty [path]'), 26)} ${theme.muted('Audit trailers, .agents shape, and PURGE_VALUE')}`,
    `${padVisible(theme.ivory('dove stories [dir]'), 26)} ${theme.muted('Rank pending Stories from STORY.md (stories-mini)')}`,
    `${padVisible(theme.ivory('dove growth [dir]'), 26)} ${theme.muted('Assess Git change growth (2-become-1)')}`,
    `${padVisible(theme.ivory('dove yo [dir]'), 26)} ${theme.muted('Compare .handoff.md with live Git state (yo-yo-yo)')}`,
    `${padVisible(theme.ivory('dove push [dir]'), 26)} ${theme.muted('Group, validate, commit, and push changes (push-it)')}`,
  ];

  const options = [
    `${padVisible(theme.accent('--full / --mini'), 26)} ${theme.muted('Install full Canon or standalone cadencia-dove-mini')}`,
    `${padVisible(theme.accent('--client <list>'), 26)} ${theme.muted(`Targets: ${ALL_CLIENT_IDS.join(', ')}, auto, all`)}`,
    `${padVisible(theme.accent('--dir <path>'), 26)} ${theme.muted('Target project directory (default: .)')}`,
    `${padVisible(theme.accent('-t, --text <str>'), 26)} ${theme.muted('Treat target explicitly as a string')}`,
    `${padVisible(theme.accent('-m, --message <msg>'), 26)} ${theme.muted('Commit message for `dove push`')}`,
    `${padVisible(theme.accent('--dry-run'), 26)} ${theme.muted('Preview planned links and changes without writing')}`,
    `${padVisible(theme.accent('-y, --yes'), 26)} ${theme.muted('Accept defaults without interactive prompts')}`,
    `${padVisible(theme.accent('--plain, --no-logo'), 26)} ${theme.muted('Disable ANSI color or header portrait')}`,
  ];

  stdout.write(`${renderBox(commands, theme, { title: theme.accent('Commands') })}\n\n`);
  stdout.write(`${renderBox(options, theme, { title: theme.accent('Options') })}\n\n`);
  stdout.write(`${theme.muted('Examples:')}\n`);
  stdout.write(`  ${theme.ivory('npx @joacorandom/dove init')}\n`);
  stdout.write(`  ${theme.ivory('dove check "the person guides the machine"')}\n`);
  stdout.write(`  ${theme.ivory('dove check README.md')}\n`);
  stdout.write(`  ${theme.ivory('dove check .')}\n`);
}

function printSkills(ctx) {
  const { theme, stdout, packageRoot } = ctx;
  const skills = readBundledSkills(packageRoot);
  printBanner(ctx, `${skills.length} bundled Canon skills`);

  const lines = skills.map((skill) => {
    const desc = skill.description.length > 64
      ? `${skill.description.slice(0, 61)}...`
      : skill.description;
    return `${padVisible(theme.ivory(skill.name), 22)} ${theme.muted(desc)}`;
  });

  stdout.write(`${renderBox(lines, theme, { title: theme.accent('Skills') })}\n`);
}

async function promptInstallChoices(ctx, state, initialMode, initialClient) {
  const rl = createInterface({ input: ctx.stdin, output: ctx.stdout });
  try {
    let mode = initialMode;
    if (!mode) {
      ctx.stdout.write(`${ctx.theme.accent('1)')} Full Canon (vendor/dove-canon + symlinks)\n`);
      ctx.stdout.write(`${ctx.theme.accent('2)')} Mini skill only (${MINI_SKILL_NAME})\n`);
      const answer = (await rl.question(`${ctx.theme.ivory('Choose install mode [1/2] (1):')} `)).trim();
      mode = answer === '2' ? 'mini' : 'full';
    }

    let clientArg = initialClient;
    if (!clientArg) {
      const detected = ALL_CLIENT_IDS.filter((id) => state.clients[id].detected);
      const hint = detected.length > 0 ? detected.join(',') : 'claude,codex';
      const answer = (
        await rl.question(`${ctx.theme.ivory(`Target clients (${ALL_CLIENT_IDS.join(',')},all) [${hint}]:`)} `)
      ).trim();
      clientArg = answer || hint;
    }

    return { mode, clientArg };
  } finally {
    rl.close();
  }
}

function renderActionLine(result, theme) {
  const label = result.path;
  if (result.status === 'planned') {
    const detail = result.target ? ` -> ${result.target}` : result.method ? ` (${result.method})` : '';
    return `${theme.accent('•')} ${padVisible(label, 30)} ${theme.muted(`${result.type}${detail}`)}`;
  }
  if (result.status === 'applied') {
    const detail = result.target ? ` -> ${result.target}` : '';
    return `${theme.ok('✔')} ${padVisible(label, 30)} ${theme.muted(`applied${detail}`)}`;
  }
  if (result.status === 'skip-linked' || result.status === 'skip-current') {
    return `${theme.ok('✔')} ${padVisible(label, 30)} ${theme.muted('already current')}`;
  }
  return `${theme.warn('⚠')} ${padVisible(label, 30)} ${theme.warn(`skipped (${result.reason})`)}`;
}

async function runInit(ctx, values, targetDir) {
  const { theme, stdout, packageRoot } = ctx;
  const state = inspectProjectState(targetDir);
  printBanner(ctx, `Target: ${state.targetDir}`);

  if (values.full && values.mini) {
    throw new Error('Choose either --full or --mini, not both.');
  }

  let mode = values.mini ? 'mini' : values.full ? 'full' : null;
  let clientArg = values.client || null;

  const canPrompt = Boolean(ctx.stdin.isTTY && stdout.isTTY && !values.yes);
  if (canPrompt && (!mode || !clientArg)) {
    ({ mode, clientArg } = await promptInstallChoices(ctx, state, mode, clientArg));
    stdout.write('\n');
  } else {
    mode = mode || 'full';
    clientArg = clientArg || 'auto';
  }

  const clients = resolveTargetClients(clientArg, state);
  const actions = planInstallActions({ state, packageRoot, mode, clients });

  if (values['dry-run']) {
    const results = applyInstallActions(actions, state.targetDir, { dryRun: true });
    const lines = results.map((item) => renderActionLine(item, theme));
    stdout.write(`${renderBox(lines, theme, { title: theme.accent('Dry Run Plan') })}\n`);
    return 0;
  }

  const spinner = createSpinner(`Wiring Dove (${mode}) for ${clients.join(', ')}...`, theme, stdout);
  try {
    const results = applyInstallActions(actions, state.targetDir);
    const hasCollisions = results.some((item) => item.status === 'collision');
    if (hasCollisions) {
      spinner.warn('Completed with skipped collisions (existing files kept untouched).');
    } else {
      spinner.succeed(`Dove (${mode}) ready in ${state.targetDir}`);
    }

    const lines = results.map((item) => renderActionLine(item, theme));
    stdout.write(`\n${renderBox(lines, theme, { title: theme.accent('Result') })}\n`);
    return hasCollisions ? 2 : 0;
  } catch (err) {
    spinner.fail(err.message);
    return 1;
  }
}

function runUpdate(ctx, values, targetDir) {
  const { theme, stdout, packageRoot } = ctx;
  const state = inspectProjectState(targetDir);
  printBanner(ctx, `Updating in ${state.targetDir}`);

  if (state.canon.kind === 'none') {
    stdout.write(`${theme.warn('⚠')} No Dove installation found in ${state.targetDir}. Run \`dove init\` first.\n`);
    return 1;
  }

  const spinner = createSpinner(`Updating ${state.canon.kind} installation...`, theme, stdout);
  try {
    const outcome = updateCanonInstallation(state, packageRoot, { dryRun: Boolean(values['dry-run']) });
    const verb = values['dry-run'] ? 'Would update' : 'Updated';
    if (outcome.kind === 'mini') {
      const count = outcome.updated.length;
      spinner.succeed(count > 0 ? `${verb} ${count} mini skill file(s).` : 'Mini skill files are already current.');
    } else {
      spinner.succeed(`${verb} ${outcome.kind} Canon at ${outcome.path}.`);
    }
    return 0;
  } catch (err) {
    spinner.fail(err.message);
    return 1;
  }
}

function resolveCheckArg(values, positionals) {
  if (values.text) return values.text;
  if (positionals.length > 1) return positionals.slice(1).join(' ');
  return '';
}

function runDeLaCaseCommand(ctx, values, positionals, baseDir) {
  const input = resolveCheckArg(values, positionals);
  if (!input) {
    throw new Error('Provide a string or Markdown path, e.g. `dove delacase "the person rests"`.');
  }
  printBanner(ctx, 'DeLaCase converter & passage check');

  const candidate = path.resolve(baseDir, input);
  if (!values.text && fs.existsSync(candidate) && fs.lstatSync(candidate).isFile()) {
    const report = auditMarkdownFile(candidate);
    ctx.stdout.write(`${renderDeLaCaseOutput(report, ctx.theme)}\n`);
    return report.findings.length > 0 ? 2 : 0;
  }

  const result = runDeLaCaseOnString(input);
  ctx.stdout.write(`${renderDeLaCaseOutput(result, ctx.theme)}\n`);
  return result.valid ? 0 : 2;
}

async function promptPushMessages(ctx, plan) {
  const rl = createInterface({ input: ctx.stdin, output: ctx.stdout });
  try {
    const messages = {};
    for (const group of plan.groups) {
      const answer = (
        await rl.question(`${ctx.theme.ivory(`Commit message for ${group.area} [${group.defaultMessage}]:`)} `)
      ).trim();
      messages[group.area] = answer || group.defaultMessage;
    }
    const confirm = (
      await rl.question(`${ctx.theme.ivory(`Commit and push ${plan.groups.length} group(s) to ${plan.upstream}? [y/N]:`)} `)
    ).trim().toLowerCase();
    return confirm === 'y' || confirm === 'yes' ? messages : null;
  } finally {
    rl.close();
  }
}

async function runPushCommand(ctx, values, target) {
  const { theme, stdout } = ctx;
  const plan = inspectPushPlan(target);
  printBanner(ctx, `PushIt: ${path.basename(target)}`);
  stdout.write(`${renderPushPlanOutput(plan, theme)}\n`);

  if (!plan.isGitRepo) return 1;
  if (plan.entries.length === 0) return 0;
  if (values['dry-run']) return 0;

  if (plan.credentialWarnings.length > 0 || plan.attributionHits.length > 0) {
    stdout.write(`\n${theme.warn('⚠')} Resolve flagged warnings before committing.\n`);
    return 2;
  }
  if (!plan.upstream) {
    stdout.write(`\n${theme.warn('⚠')} Branch "${plan.branch}" has no upstream; create or set it before pushing.\n`);
    return 2;
  }

  let messages = values.message ? { default: values.message } : null;
  const canPrompt = Boolean(ctx.stdin.isTTY && stdout.isTTY && !values.yes);
  if (!messages && canPrompt) {
    stdout.write('\n');
    messages = await promptPushMessages(ctx, plan);
    if (!messages) {
      stdout.write(`${theme.muted('Push cancelled.')}\n`);
      return 0;
    }
  } else if (!messages && values.yes) {
    messages = {};
  } else if (!messages) {
    stdout.write(`\n${theme.muted('Preview only. Pass --yes or -m "<message>" to commit and push.')}\n`);
    return 0;
  }

  const spinner = createSpinner(`Validating, committing, and pushing to ${plan.upstream}...`, theme, stdout);
  try {
    const result = executePushPlan(plan, { messages });
    spinner.succeed(`Pushed ${result.commits.length} commit(s) to ${result.upstream}`);
    const summary = result.commits.map((c) => `${theme.ok('✔')} ${theme.accent(c.sha)} ${theme.ivory(c.message)}`);
    summary.push(`${theme.muted('Publish:')} ${result.publish.detail}`);
    stdout.write(`\n${renderBox(summary, theme, { title: theme.accent('PushIt Result') })}\n`);
    return 0;
  } catch (err) {
    spinner.fail(err.message);
    return 1;
  }
}

/**
 * Execute the Dove CLI and return a process exit code.
 */
export async function runDoveCli(argv, io = {}) {
  const stdout = io.stdout || process.stdout;
  const stderr = io.stderr || process.stderr;
  const stdin = io.stdin || process.stdin;
  const env = io.env || process.env;
  const packageRoot = io.packageRoot || path.resolve(import.meta.dirname, '..', '..');

  const { values, positionals } = parseCliInput(argv);
  const colorMode = detectColorMode({ plain: Boolean(values.plain), stream: stdout, env });
  const ctx = {
    stdout,
    stderr,
    stdin,
    env,
    packageRoot,
    version: readPackageVersion(packageRoot),
    theme: createTheme(colorMode),
    noLogo: Boolean(values['no-logo']),
  };

  if (values.version) {
    stdout.write(`dove v${ctx.version}\n`);
    return 0;
  }

  const command = (positionals[0] || 'help').toLowerCase();
  const baseDir = values.dir || io.cwd || env.DOVE_CALLER_DIR || process.cwd();

  try {
    if (values.help || command === 'help') {
      printHelp(ctx);
      return 0;
    }
    if (command === 'status') {
      const state = inspectProjectState(baseDir);
      printBanner(ctx, `Workspace: ${path.basename(state.targetDir) || state.targetDir}`);
      stdout.write(`${renderStatusOutput(state, ctx.theme)}\n`);
      return 0;
    }
    if (command === 'skills' || command === 'list') {
      printSkills(ctx);
      return 0;
    }
    if (command === 'init' || command === 'install' || command === 'join' || command === 'joining-you') {
      const initValues = command === 'join' || command === 'joining-you' ? { ...values, full: true } : values;
      return await runInit(ctx, initValues, baseDir);
    }
    if (command === 'update') {
      return runUpdate(ctx, values, baseDir);
    }
    if (command === 'delacase' || command === 'de-la-case') {
      return runDeLaCaseCommand(ctx, values, positionals, baseDir);
    }
    if (command === 'dirrty' || command === 'unbrand') {
      const target = path.resolve(baseDir, positionals[1] || '.');
      printBanner(ctx, `Dirrty scan: ${path.basename(target)}`);
      const report = runDirrtyCheck(target, { env });
      stdout.write(`${renderDirrtyOutput(report, ctx.theme)}\n`);
      return report.trailerHits.length > 0 || (report.secretReport?.matches ?? 0) > 0 ? 2 : 0;
    }
    if (command === 'stories' || command === 'stories-mini') {
      const target = path.resolve(baseDir, positionals[1] || '.');
      printBanner(ctx, `Stories in ${path.basename(target)}`);
      stdout.write(`${renderStoriesOutput(runStoriesTriage(target), ctx.theme)}\n`);
      return 0;
    }
    if (command === 'growth' || command === '2-become-1') {
      const target = path.resolve(baseDir, positionals[1] || '.');
      printBanner(ctx, `Growth check: ${path.basename(target)}`);
      stdout.write(`${renderGrowthOutput(runGrowthCheck(target), ctx.theme)}\n`);
      return 0;
    }
    if (HANDOFF_COMMANDS.has(command)) {
      // A spoken greeting such as `dove hey dove` is not a directory named "dove".
      const rest = GREETING_COMMANDS.has(command) && positionals[1] === 'dove' ? positionals.slice(2) : positionals.slice(1);
      const target = path.resolve(baseDir, rest[0] || '.');
      printBanner(ctx, `Continuity: ${path.basename(target)}`);
      stdout.write(`${renderHandoffOutput(runHandoffCheck(target), ctx.theme)}\n`);
      return 0;
    }
    if (command === 'push' || command === 'push-it') {
      const target = path.resolve(baseDir, positionals[1] || '.');
      return await runPushCommand(ctx, values, target);
    }
    if (command === 'check') {
      const targetArg = resolveCheckArg(values, positionals);
      const bundle = runContextualCheck(targetArg, baseDir, { forceText: Boolean(values.text), env });
      printBanner(ctx, `Contextual check (${bundle.kind})`);
      stdout.write(`${renderContextualCheckOutput(bundle, ctx.theme)}\n`);
      return 0;
    }

    stderr.write(`${ctx.theme.err('✖')} Unknown command "${command}". Run \`dove --help\`.\n`);
    return 1;
  } catch (err) {
    stderr.write(`${ctx.theme.err('✖')} ${err.message}\n`);
    return 1;
  }
}
