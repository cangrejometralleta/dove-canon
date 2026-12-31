import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npmExecPath = process.env.npm_execpath;
const dryRun = process.argv.includes('--dry-run');
const unknown = process.argv.slice(2).filter((argument) => argument !== '--dry-run');

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function runNpm(args) {
  if (npmExecPath) return run(process.execPath, [npmExecPath, ...args]);
  if (process.platform !== 'win32') return run('npm', args);
  return run(process.env.ComSpec, ['/d', '/s', '/c', `npm ${args.join(' ')}`]);
}

function capture(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout.trim();
}

if (unknown.length > 0) {
  console.error('Usage: npm run publish -- [--dry-run]');
  process.exit(2);
}

runNpm(['run', 'test']);

if (!dryRun) {
  const branch = capture('git', ['branch', '--show-current']);
  if (branch !== 'main') {
    console.error(`Publish refused: the current branch is '${branch}'; switch to main.`);
    process.exit(1);
  }

  const changes = capture('git', ['status', '--porcelain']);
  if (changes) {
    console.error('Publish refused: commit or stash local changes first.');
    process.exit(1);
  }

  runNpm(['whoami']);
}

if (dryRun) {
  runNpm(['pack', '--dry-run']);
} else {
  runNpm(['publish', '--access', 'public']);
}
