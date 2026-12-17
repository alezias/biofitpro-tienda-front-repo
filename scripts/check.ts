// One command for every quality check: `npm run check [-- --fast|--e2e|--e2e-only|--mutation|--all]`.
// --e2e-only runs check.e2e alone: the e2e job of ci.yml, which runs beside the fast job.
// The steps come from tooling/project.config.ts (check.fast, check.e2e; mutation when mutation.level is not off).
// Tools run one after another (memory is often low), output streams live, a failure does not stop the run, and a
// summary table closes it. docs/development/quality-tooling.md describes each tool.
import { spawnSync } from 'node:child_process';
import { type CheckStep, loadProjectConfig } from './lib/project-config.ts';

type Status = 'pass' | 'fail' | 'report' | 'skipped';

const project = await loadProjectConfig();

// The changed files of the branch, each scored by its Stryker group. Commit first. The whole repo runs as
// `mutation-full` in CI, not here; see docs/development/ci-pipeline.md.
const MUTATION: CheckStep[] =
  project.mutation.level === 'off'
    ? []
    : [
        {
          name: 'mutation (changed files)',
          command: 'node scripts/stryker-changed.ts --run',
        },
      ];

const FLAGS = ['--fast', '--e2e', '--e2e-only', '--mutation', '--all'];
// A bare `--` is dropped: pnpm passes it through to the script.
const args = process.argv.slice(2).filter((a) => a !== '--');
const unknown = args.filter((a) => !FLAGS.includes(a));
if (unknown.length > 0) {
  console.error(`Unknown flag: ${unknown.join(' ')}. Use ${FLAGS.join(', ')}.`);
  process.exit(2);
}

const all = args.includes('--all');
const e2eOnly = args.includes('--e2e-only');
const wantE2e = all || e2eOnly || args.includes('--e2e');
const wantMutation = all || args.includes('--mutation');
const wantFast =
  !e2eOnly &&
  (all ||
    args.includes('--fast') ||
    args.includes('--e2e') ||
    args.length === 0);

const steps: CheckStep[] = [
  ...(wantFast ? project.check.fast : []),
  ...(wantE2e ? project.check.e2e : []),
  ...(wantMutation ? MUTATION : []),
];

if (steps.length === 0) {
  console.log(
    'Nothing to check yet: tooling/project.config.ts lists no step for this mode.',
  );
  process.exit(0);
}

interface Result {
  name: string;
  status: Status;
  seconds: number;
  note: string;
}

function run(command: string): number {
  const result = spawnSync(command, { stdio: 'inherit', shell: true });
  return result.status ?? 1;
}

const results: Result[] = [];
for (const step of steps) {
  console.log(`\n=== ${step.name}: ${step.command}`);
  const started = Date.now();
  if (
    step.requires &&
    spawnSync(step.requires.probe, { stdio: 'ignore', shell: true }).status !==
      0
  ) {
    // On CI a missing tool fails the run: a skipped gate must not look like a passing one.
    const onCi = Boolean(process.env.CI);
    console.log(
      `${onCi ? 'failed' : 'skipped'}: not installed. Install with: ${step.requires.hint}`,
    );
    results.push({
      name: step.name,
      status: onCi ? 'fail' : 'skipped',
      seconds: 0,
      note: step.requires.hint,
    });
    continue;
  }
  const code = run(step.command);
  const seconds = (Date.now() - started) / 1000;
  const status: Status =
    code !== 0 ? 'fail' : step.kind === 'report' ? 'report' : 'pass';
  results.push({
    name: step.name,
    status,
    seconds,
    note: code !== 0 ? `exit ${code}` : '',
  });
}

const width = Math.max(...results.map((r) => r.name.length), 4);
console.log('\n=== Summary');
for (const r of results) {
  const time = r.seconds > 0 ? `${r.seconds.toFixed(1)} s` : '-';
  console.log(
    `${r.name.padEnd(width)}  ${r.status.padEnd(7)}  ${time.padStart(8)}  ${r.note}`,
  );
}
const failed = results.filter((r) => r.status === 'fail');
console.log(
  failed.length > 0 ? `\n${failed.length} failed` : '\nAll gates passed',
);
process.exit(failed.length > 0 ? 1 : 0);
