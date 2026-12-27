// The unit tests of a push, run by .githooks/pre-push with git's lines on stdin. A failing test refuses the push. The run
// has a time limit: when it passes with no failure, the push goes on and CI runs the rest. See
// docs/development/ci-pipeline.md.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProjectConfig } from './lib/project-config.ts';
import { filesToTest, isNoCommit, parsePushedRefs } from './lib/push-tests.ts';
import { FAILED } from './push-reporter.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIMIT_MINUTES = 2;

function git(args: readonly string[]): string | undefined {
  const result = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
  });
  return result.status === 0 ? result.stdout.trim() : undefined;
}

const filesSince = (commit: string): string[] =>
  (
    git([
      '-c',
      'core.quotePath=false',
      'diff',
      '--name-only',
      commit,
      'HEAD',
    ]) ?? ''
  )
    .split('\n')
    .filter((line) => line !== '');

/** Runs `vitest related`. On Windows the whole process tree is ended, as the workers outlive their parent. */
function runTests(files: readonly string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'),
        'related',
        '--run',
        '--bail=1',
        '--passWithNoTests',
        '--reporter=dot',
        `--reporter=${join(ROOT, 'scripts', 'push-reporter.ts')}`,
        ...files,
      ],
      { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] },
    );
    let late = false;
    let failed = false;
    child.on('message', (message) => {
      if (message === FAILED) failed = true;
    });
    const timer = setTimeout(
      () => {
        late = true;
        if (process.platform === 'win32' && child.pid !== undefined)
          spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
            stdio: 'ignore',
          });
        else child.kill('SIGKILL');
      },
      LIMIT_MINUTES * 60 * 1000,
    );
    const done = (code: number | null) => {
      clearTimeout(timer);
      if (late && !failed) {
        console.log(
          `pre-push: stopped after ${LIMIT_MINUTES} minutes with no failure; the rest is left to CI`,
        );
        resolve(0);
      } else if (code === 0) resolve(0);
      else {
        console.error(
          'pre-push: refused, the unit tests fail. Fix them and push again.',
        );
        resolve(1);
      }
    };
    child.once('error', () => done(1));
    child.once('close', done);
  });
}

async function main(): Promise<number> {
  // Git sets GIT_DIR and others for a hook. A test that makes its own repository must not see them.
  for (const name of (git(['rev-parse', '--local-env-vars']) ?? '').split('\n'))
    delete process.env[name.trim()];

  const head = git(['rev-parse', 'HEAD']);
  const ref = parsePushedRefs(readFileSync(0, 'utf8')).find(
    ({ localSha }) => localSha === head,
  );
  // A deleted branch, or a commit that is not checked out here: its tests cannot run here.
  if (ref === undefined) return 0;
  const { defaultBranch } = await loadProjectConfig();
  const base = git(['merge-base', `origin/${defaultBranch}`, 'HEAD']);
  if (base === undefined) {
    console.log(
      `pre-push: no origin/${defaultBranch} to compare with; no test runs`,
    );
    return 0;
  }
  const known =
    !isNoCommit(ref.remoteSha) &&
    git(['cat-file', '-e', `${ref.remoteSha}^{commit}`]) !== undefined;
  const files = filesToTest(
    filesSince(base),
    known ? filesSince(ref.remoteSha) : undefined,
    (file) => existsSync(join(ROOT, file)),
  );
  if (files.length === 0) return 0;

  if (!existsSync(join(ROOT, 'node_modules', 'vitest'))) {
    console.error('pre-push: refused, the packages are not installed here');
    return 1;
  }
  console.log(
    `pre-push: the unit tests related to ${files.length} changed file(s)`,
  );
  return runTests(files);
}

process.exitCode = await main();
