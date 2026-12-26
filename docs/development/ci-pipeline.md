# CI pipeline

How the checks run on GitHub Actions, which ones block a merge, and how to read and extend them. The tools themselves are described in [quality-tooling.md](quality-tooling.md).

## 1. Workflows and jobs

| Workflow | Trigger | Job | What it runs | Limit |
| --- | --- | --- | --- | --- |
| `ci.yml` | push to `main`, pull request, by hand | `fast` | actionlint, gitleaks, then `npm run check -- --fast` (check.fast in `tooling/project.config.ts`), then `npm run build:demo` ([development.md](../development.md), "The demo store") | 25 min |
| | | `e2e` | `node scripts/check.ts --e2e-only` (check.e2e): the build, then the Playwright browser suite (details in "Troubleshooting" below and [testing.md](testing.md), "UI, end-to-end and browser tests") | 40 min |
| | | `mutation-diff` | Stryker on the source files the branch changed, then the judgement ("Mutation testing" below); pull requests and manual starts only, not a push to `main`; ends at once when `mutation.level` is `off` | 240 min |
| `mutation-full.yml` | nightly, by hand | `gate`, `shard` per group, `merge` | only with `mutation.level` `full`: every file of every group, judged as one run, with a per-file baseline and a trend of the last 10 runs | 120 min per shard |
| `mutation-branch.yml` | by hand (`ref`, `base`) | `mutation` | `mutation-diff` for a pushed branch with no pull request yet; runs even when `mutation.level` is `off` (someone asked for it) | 240 min |
| `security.yml` | weekly, by hand | `audit` | the audit as a gate, so an advisory published between pushes fails it. No CodeQL: a private repo on the free plan has no code scanning | 10 min |
| `windows.yml`, `macos.yml` | weekly, by hand | `unit` | `npm run coverage` on that system (not a gate) | 40 min |
| `astro-canary.yml` (Astro only) | weekly, by hand | `canary`, `report` | the fast and e2e checks on `astro@latest` and the pre-release tag; a failure comments on one open `astro-canary` issue (not a gate) | 40 min |

- **What a push to `main` runs.** A push that changes only notes (`internal/`, or `docs/` except `docs/decisions.md` and `docs/handoff/catalog/`, which checks read) starts no run: it is a record, not code. Any other push runs `fast` and `e2e`, so a merge that breaks the build or a browser path shows at once. `mutation-diff` does not run on a push to `main`: the pull request already scored the same files. To score a branch or `main` by hand, run `gh workflow run mutation-branch.yml -f ref=<branch or main> -f base=<base>` (`gh workflow run ci.yml --ref <branch>` also runs `mutation-diff`, against origin/main); `mutation-full` also runs on its schedule. A pull request always runs all three jobs. This saves about a third of the Actions minutes of a busy week (record commits ran the full set; `mutation-diff` was about 1 billed minute of about 5 per run).
- **The three jobs of `ci.yml` run side by side**, so a push is green after the slowest one, not after `fast` plus the slowest.
- Every workflow has `permissions: contents: read` (plus what one job needs, such as `security-events: write`), uses no secret and runs on `pull_request`, never `pull_request_target`.
- A pull-request run cancels the one it supersedes. Runs on `main` are not cancelled.
- A tool missing on CI **fails** its step: with `CI` set, `check.ts` turns "skipped" into "failed".
- Node comes from `.node-version`. Actions are pinned to full commit SHAs with the version in a comment; Dependabot updates them weekly.

## 2. What blocks a merge

| Check | Blocks? |
| --- | --- |
| `fast` | yes |
| `e2e` | yes |
| `mutation-diff` (pull requests and manual runs) | no for the merge button; read it before you ask for review (rules below) |
| `mutation-full` | no. It runs after the merge; a release is tagged only when it is green |

Two repository rulesets (`main` and `staging`) block force pushes and deletion; they require no pull request, because the CMS publishes straight to `main`. The `pre-push` hook refuses a push to `main` (except one that changes only `internal/`, when that folder is tracked), and every change goes through a pull request the Lead opens. Task pull requests target `staging` and the release goes `staging` into `main` (development.md, "Staging"). The Lead merges after the Reviewer clears the PR and the required checks are green, once GitHub's head SHA equals the last pushed commit; the user merges the PRs the project reserves, among them the cart and checkout paths (listed in `internal/README.md`, "Working rules"). A red check does not disable the merge button, so read the checks before you merge.

### Mutation check rules

1. **Before review.** A pull request is ready for review when `mutation-diff` has finished on the last push and its survivors were read (killed with tests or classified). A red or unread run blocks the review, not the button.
2. **Merged before it finished, or red.** The survivors are fixed in a follow-up pull request before other work starts in the same area, and never carried to a release.
3. **`no-mutation` label.** Set it when the pull request is opened (adding it later affects the next push). Allowed for a hotfix, for a change with no source file, and for the `staging` to `main` release pull request (each task was already scored). Say in the PR body why it is set.

The pre-commit hook (`.githooks/pre-commit`, a few seconds) is the fast tier in front of CI: gitleaks on the staged changes, typecheck, lint, format and depcruise. Enable it per clone with `git config core.hooksPath .githooks`.

The pre-push hook (`.githooks/pre-push`) also runs the unit tests of the files you push (`scripts/pre-push.ts`, `vitest related`): every test that imports one of them, also through other files. A failing test refuses the push, and the run stops at the first. It has 2 minutes; when they pass with no failure the push goes on, says so, and CI runs the rest. A push with no code file runs nothing, and so does one of a branch that is not checked out. The tests read the working tree, so uncommitted changes count. The changed files are counted from `main`, so the first push of a branch cut from `staging` also tests what `staging` has beyond `main`. Give `git push` a timeout of at least 5 minutes.

## 3. Mutation testing

`node scripts/stryker-changed.ts --run` (the `mutation-diff` job, and `npm run check -- --mutation` locally):

1. **Changed set.** The files changed from the merge base with the base branch to `HEAD`: in the job, the pull request's own base (so a pull request into another task branch or `staging` is scored on its own changes only); locally, `origin/main` unless `--base <ref>` names another. A changed `foo.test.ts` counts as a change to `foo.ts`. Files outside the `mutate` list of `tooling/stryker/stryker.config.json` are dropped.
2. **Groups.** Each file belongs to the first group of `mutation.groups` whose prefix matches. Each group runs with `tooling/stryker/stryker.group.config.mjs` and its own Vitest config, so only its tests run. A file that matches no group fails the plan, so a new folder cannot be skipped silently.
3. **Run.** Each group goes through `scripts/stryker-run.mjs` (a copy of `HEAD` with no git repository above it). Stryker itself never fails on a score; the judgement does.
4. **Judgement** (`scripts/lib/stryker-score.ts`). The score of a file is killed + timeout over killed + timeout + survived + no coverage. The job fails when the changed set scores under 75, a changed file under 80 (unless a waiver lowers it), or a group has no report or mutated nothing.

**Waivers.** `tooling/mutation-waivers.json` is an array of `{ "file", "floor", "reason", "task" }`. `floor` is under 80 and lowers one file's floor, never the overall 75. Add one only when a real run needs it, and review it like code.

**Levels in practice.** Every change: write the tests the way [testing.md](testing.md) says. Every pull request: `mutation-diff`. Every release (level `full`): start `gh workflow run mutation-full.yml` when the last pull request is merged, and tag only when it is green.

### How often to push a pull request branch

Each push to a pull request branch starts `fast`, `e2e` and `mutation-diff` again.

1. **Check before you push.** Run the targeted tests of the files you changed, and let the pre-commit and pre-push hooks run. Do not use CI to find out whether a test passes.
2. **Commit as often as you like; push when the change is reviewable.** After that, push only to fix a red check, to answer a review, or when the change itself changed.
3. **Batch the fixes.** Read the whole failure first (`gh run view <id> --log-failed`), fix everything, push once.
4. **Do not poll a run in progress.** Read `gh pr checks <number>` when the run is due.
5. **Target: 2 or 3 pushes per pull request.** More than 4 means tests were not run locally; say so in the hand-back.

## 4. Reading the results

- **The job summary** has one table: a row per changed file with its score, killed / valid, floor and status (`pass`, `FAIL`, `under 80`, `no mutants`, `(waived)`), the overall score, the failures and the time per group.
- **Artifacts:** `coverage` (from `fast`), `mutation-diff` (plan, summary, per-group reports), `mutation-<group>` and `mutation-baseline` (from `mutation-full`, 90 days).
- **Survivors** are in the job log, in the group's Stryker output: the original and changed code and the tests that ran.

## 5. Adding a gate

1. Put the logic in a script under `scripts/`, with unit tests in the `scripts` Vitest project (pure rules in `scripts/lib/`).
2. Add a step to `check.fast` in `tooling/project.config.ts` if it is quick, or to `check.e2e`, or a job in `ci.yml` if it needs its own runner. Make it fail on CI when its tool is missing (`requires`).
3. Add a row to the overview of [quality-tooling.md](quality-tooling.md).
4. If it should block merges, add it to the table in "What blocks a merge"; that table is the required-check list the Lead merges on (`internal/Roles/Lead.md`, step "Hand over").

A new mutation group is one entry in `mutation.groups` (before any group whose prefix contains its folder), plus a Vitest config if it should run fewer tests than the default. `mutation-full.yml` reads the groups itself.

## 6. Troubleshooting

- **Fails on Linux, passes on Windows:** path separators, case-sensitive paths, file modes, `.bin` shims. Fix the code or the test; do not add a skip.
- **A timing test failed once:** re-run the job once. A second failure is real.
- **"skipped" turned into a failure:** a tool is missing on the runner. Install it in the workflow at a pinned version, checksum checked.
- **`e2e` fails and the cause is not clear:** the whole output of the run is in the `e2e-output` artifact (`e2e.log`). The job installs Chromium by itself once `playwright` resolves, so no workflow change is needed for it. Reproduce locally with `npm run build`, then `npm run test:e2e` (`npx playwright install chromium` once). The suite takes about 25 s locally, plus a 15 s build; keep the whole job (install, Chromium download, build, suite) under 5 minutes.
- **`mutation-diff` says "no report for group" or "mutated nothing":** the Stryker run broke. Read the group's log lines before the table.
- **`no Stryker group for <file>`:** add a prefix to `mutation.groups`.
