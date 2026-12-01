import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { runDoveCli } from '../src/commands.mjs';
import { runContextualCheck } from '../src/ops/check.mjs';
import { auditMarkdownFile, runDeLaCaseOnString } from '../src/ops/delacase.mjs';
import { runDirrtyCheck } from '../src/ops/dirrty.mjs';
import { executePushPlan, inspectPushPlan } from '../src/ops/push.mjs';
import { auditCodeFile, runGrowthCheck, runStoriesTriage } from '../src/ops/workspace.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
const tempDirs = [];

function makeTempDir(prefix = 'dove-ops-test-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeMemoryStream() {
  let buffer = '';
  return {
    isTTY: false,
    columns: 100,
    write(chunk) {
      buffer += String(chunk);
      return true;
    },
    read() {
      return buffer;
    },
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('DeLaCase skill operations', () => {
  it('converts lowercase prose into a <=3 emphasis DeLaCase suggestion', () => {
    const res = runDeLaCaseOnString('the person guides the machine');
    assert.equal(res.kind, 'prose');
    assert.equal(res.valid, true);
    assert.equal(res.converted, true);
    assert.equal(res.output, 'The Person Guides the Machine');
  });

  it('flags prose passages that exceed three emphasis capitals', () => {
    const res = runDeLaCaseOnString('The Big Red Fox Jumps Over Fast Dogs.');
    assert.equal(res.valid, false);
    assert.equal(res.issues.length, 1);
    assert.ok(res.issues[0].count > 3);
  });

  it('trims verbose code identifiers to <=3 words keeping case convention', () => {
    const pascal = runDeLaCaseOnString('GetUserAccountDataById');
    assert.equal(pascal.kind, 'code');
    assert.equal(pascal.valid, false);
    assert.equal(pascal.output, 'GetUserAccount');

    const snake = runDeLaCaseOnString('get_user_account_data_by_id');
    assert.equal(snake.output, 'get_user_account');

    const ok = runDeLaCaseOnString('fetchAccount');
    assert.equal(ok.valid, true);
    assert.equal(ok.output, 'fetchAccount');
  });

  it('audits Markdown files for DeLaCase budget and emoji limits', () => {
    const dir = makeTempDir();
    const mdPath = path.join(dir, 'sample.md');
    fs.writeFileSync(
      mdPath,
      '# Title\n\nToo Many Loud Capitals Here Now.\n\nTwo emojis 🚀🔥 here.\n',
      'utf8'
    );
    const report = auditMarkdownFile(mdPath);
    assert.equal(report.findings.some((f) => f.rule === 'de-la-case'), true);
    assert.equal(report.findings.some((f) => f.rule === 'emoji'), true);
  });
});

describe('Dirrty and code audit operations', () => {
  it('detects attribution trailers and PURGE_VALUE matches without echoing the secret', () => {
    const dir = makeTempDir();
    const filePath = path.join(dir, 'notes.txt');
    const trailer = ['Co-Authored', 'By: Demo Bot'].join('-');
    const secret = ['TOK', 'XYZ', '987'].join('_');
    fs.writeFileSync(filePath, `hello\n${trailer}\n${secret}\n`, 'utf8');

    const report = runDirrtyCheck(dir, { env: { PURGE_VALUE: secret } });
    assert.equal(report.trailerHits.length, 1);
    assert.equal(report.secretReport.matches, 1);
    assert.equal(report.secretReport.files, 1);
  });

  it('flags >3-word function names in code files', () => {
    const dir = makeTempDir();
    const codePath = path.join(dir, 'sample.js');
    fs.writeFileSync(codePath, 'function loadUserProfileDataById() { return 1; }\n', 'utf8');

    const audit = auditCodeFile(codePath);
    assert.equal(audit.supported, true);
    assert.equal(audit.findings.length, 1);
    assert.equal(audit.findings[0].rule, 'naming');
  });
});

describe('Workspace triage and contextual check router', () => {
  it('triages active Stories in STORY.md', () => {
    const triage = runStoriesTriage(REPO_ROOT);
    assert.equal(triage.hasIndex, true);
    assert.ok(triage.stories.length > 0);
    assert.equal(triage.nextCandidate.status, 'READY');
  });

  it('assesses Git growth on the repository root', () => {
    const growth = runGrowthCheck(REPO_ROOT);
    assert.equal(growth.isGitRepo, true);
    assert.ok(['Clean', 'Together', 'Split', 'Unclear'].includes(growth.state));
  });

  it('routes strings, files, and directories contextually via runContextualCheck', async () => {
    const strBundle = runContextualCheck('the person rests', REPO_ROOT);
    assert.equal(strBundle.kind, 'string');
    assert.deepEqual(strBundle.skillsApplied, ['de-la-case', 'emoji']);

    const fileBundle = runContextualCheck('README.md', REPO_ROOT);
    assert.equal(fileBundle.kind, 'file');
    assert.equal(fileBundle.fileType, 'markdown');
    assert.ok(fileBundle.skillsApplied.includes('translations'));

    const dirBundle = runContextualCheck('.', REPO_ROOT);
    assert.equal(dirBundle.kind, 'directory');
    assert.ok(dirBundle.skillsApplied.includes('stories-mini'));

    const out = makeMemoryStream();
    const code = await runDoveCli(['check', 'getUserAccountDataById', '--no-logo', '--plain'], {
      stdout: out,
      packageRoot: REPO_ROOT,
    });
    assert.equal(code, 0);
    assert.match(out.read(), /getUserAccount/);
  });
});

describe('Greeting aliases', () => {
  it('runs the handoff check through the Dove greetings', async () => {
    const viaHandoff = makeMemoryStream();
    const viaYo = makeMemoryStream();
    const io = (stdout) => ({ stdout, cwd: REPO_ROOT, packageRoot: REPO_ROOT });
    assert.equal(await runDoveCli(['handoff', '--no-logo', '--plain'], io(viaHandoff)), 0);
    assert.equal(await runDoveCli(['yo', '--no-logo', '--plain'], io(viaYo)), 0);
    assert.equal(viaYo.read(), viaHandoff.read());

    for (const greeting of [['hey'], ['hi'], ['sup'], ['hey', 'dove'], ['yo', 'dove']]) {
      const out = makeMemoryStream();
      assert.equal(await runDoveCli([...greeting, '--no-logo', '--plain'], io(out)), 0);
      assert.equal(out.read(), viaHandoff.read());
    }
  });
});

describe('PushIt inspection and execution', () => {
  it('inspects repository push plan and runs dry-run without mutating Git', async () => {
    const plan = inspectPushPlan(REPO_ROOT);
    assert.equal(plan.isGitRepo, true);
    assert.equal(plan.branch, 'main');
    assert.equal(plan.upstream, 'origin/main');
    assert.equal(plan.publish.kind, 'source-installed');

    const out = makeMemoryStream();
    const code = await runDoveCli(['push', '--dry-run', '--no-logo', '--plain'], {
      stdout: out,
      cwd: REPO_ROOT,
      packageRoot: REPO_ROOT,
    });
    assert.equal(code, 0);
    assert.match(out.read(), /PushIt/);
  });

  it('refuses executePushPlan when credential warnings, attribution marks, or missing upstream exist', () => {
    assert.throws(
      () =>
        executePushPlan({
          isGitRepo: true,
          branch: 'main',
          upstream: 'origin/main',
          entries: [{ path: 'a.txt' }],
          groups: [{ area: 'root', paths: ['a.txt'], defaultMessage: 'Add a.txt' }],
          credentialWarnings: [{ file: 'a.txt', line: 3 }],
          attributionHits: [],
          validations: [],
        }),
      /Possible credential/
    );

    assert.throws(
      () =>
        executePushPlan({
          isGitRepo: true,
          branch: 'feat/test',
          upstream: null,
          entries: [{ path: 'a.txt' }],
          groups: [{ area: 'root', paths: ['a.txt'], defaultMessage: 'Add a.txt' }],
          credentialWarnings: [],
          attributionHits: [],
          validations: [],
        }),
      /no upstream/
    );
  });

  it('commits grouped paths and pushes when gates pass', () => {
    const calls = [];
    const result = executePushPlan(
      {
        isGitRepo: true,
        rootDir: '/tmp/fake',
        branch: 'main',
        upstream: 'origin/main',
        entries: [{ path: 'cli/a.mjs' }],
        groups: [{ area: 'cli', paths: ['cli/a.mjs'], defaultMessage: 'Update cli' }],
        credentialWarnings: [],
        attributionHits: [],
        validations: [{ label: './cli/build.sh', cmd: 'bash', args: ['./cli/build.sh'] }],
        publish: { kind: 'source-installed', detail: 'Source-installed from main' },
      },
      {
        messages: { cli: 'Add push command' },
        execRunner: (cmd, args) => calls.push(['exec', cmd, ...args]),
        gitRunner: (args) => {
          calls.push(['git', ...args]);
          return args[0] === 'rev-parse' ? 'abc1234\n' : '';
        },
      }
    );

    assert.equal(result.commits.length, 1);
    assert.equal(result.commits[0].sha, 'abc1234');
    assert.deepEqual(calls, [
      ['exec', 'bash', './cli/build.sh'],
      ['git', 'add', '--', 'cli/a.mjs'],
      ['git', 'commit', '-m', 'Add push command'],
      ['git', 'rev-parse', '--short', 'HEAD'],
      ['git', 'push'],
    ]);
  });
});
