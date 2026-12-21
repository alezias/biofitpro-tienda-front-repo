# Quality tooling

The checks that guard a change: what each one guards, where its config is, and how to read its output. The CI side (which job runs what, what blocks a merge) is in [ci-pipeline.md](ci-pipeline.md).

Run everything from the repo root. Agents working on a feature run only the targeted tests for it; the full set is for a person running the checks, or for CI.

## Overview

| Tool | What it guards | Config | Gate? | Where it runs |
| --- | --- | --- | --- | --- |
| Strict `tsc` | type holes | `tsconfig.json`; `tooling/tsconfig.scripts.json` for the scripts | gate | pre-commit, local, CI `fast` |
| `astro check` | type errors in the `.astro` files (frontmatter, template expressions, component props), which `tsc` skips | `@astrojs/check`; `tsconfig.json` | gate (errors only; hints print but pass) | local (`npm run check:astro`, and inside `npm run check`), CI `fast`; not in pre-commit |
| ESLint for `.astro` | accessibility and Astro mistakes in the template markup of the `.astro` files, which Biome does not read | `eslint.config.mjs`; `eslint-plugin-astro` | gate | local (`npm run lint:astro`, and inside `npm run check`), CI `fast`; not in pre-commit |
| gitleaks | no secret in a commit | `tooling/security/gitleaks.toml` | gate | pre-commit, CI `fast` |
| Biome | style and common mistakes | `biome.json` | gate | pre-commit, local, CI `fast` |
| Unit tests and coverage floors | the unit tests pass, and coverage stays at 80 lines, 90 functions, 80 branches, 80 statements | `vitest.config.ts`, `vitest.projects.ts`, `vitest.app.config.ts` | gate | local, CI `fast` |
| Schemas at the boundaries | untrusted input (requests, responses, storage, forms) | code pattern | gate (tested at runtime) | in the unit tests |
| osv-scanner | known vulnerabilities in dependencies | `tooling/security/osv-scanner.toml` | gate | local (if installed), CI `fast`, weekly `security` |
| Knip | dead code, unused exports and dependencies | `knip.json` | gate (prints nothing) | local, CI `fast` |
| dependency-cruiser | import rules: cycles, tests kept out of production code, the project's layer rules | `tooling/dependency-cruiser/dependency-cruiser.cjs` | gate | pre-commit, local, CI `fast` |
| Comment ids | no task ids or internal document names in code comments | `scripts/check-comment-ids.ts`, `comments` in `tooling/project.config.ts` | gate | local, CI `fast` |
| Module graph | nothing: diagrams for people, an edge list for agents | `tooling/dependency-cruiser/dependency-cruiser-graph.cjs`, `scripts/graph.ts` | neither (a view) | local |
| End-to-end and browser suites | what only a real build and browser show | `check.e2e` in `tooling/project.config.ts` | gate (Playwright, Chromium; see [testing.md](testing.md), "UI, end-to-end and browser tests") | local `--e2e`, CI `e2e` |
| Stryker | whether the tests catch changes to the code | `tooling/stryker/stryker.config.json`, `mutation` in `tooling/project.config.ts`, `tooling/mutation-waivers.json` | gate (75 changed set, 80 per changed file) | CI `mutation-diff`, `mutation-full`, `mutation-branch`; local only as an exception |

"Gate" means a failure stops a change from landing. "Report" means the output needs a person to read it.

## How each tool is applied

- **Strict `tsc`.** On top of `strict`, turn on `noUncheckedIndexedAccess` and `noImplicitOverride` where the framework allows. When one fails, fix the code rather than relaxing the flag.
- **`astro check`** (`npm run check:astro`) type-checks the `.astro` files, which `tsc --noEmit` does not read. It takes about 30 seconds (it runs `astro sync` first), so it is not in the pre-commit hook; CI runs it once, as one of the fast gates of `npm run check`. Run it locally after changing an `.astro` file or a type its components use. Only errors fail it; warnings and hints (an unused import, a deprecated call) print and pass.
- **Biome** lints and formats the `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.json`, `.jsonc` and `.css` files that `.gitignore` does not exclude, except `dist`, `node_modules`, `.astro`, `reports`, `internal/`, `docs/handoff/` and `**/test/fixtures`. Markdown and YAML files are not checked. Biome reads only the script (frontmatter) of an `.astro` file, not its template markup, and does not format `.astro` files. ESLint covers the template: `eslint.config.mjs` loads `eslint-plugin-astro` with its accessibility config and no JS or TS rule sets, so it never repeats Biome. Rules are the recommended set plus three stricter ones: unused imports, floating promises and `any` are errors. Tests may use `any` and non-null assertions. Style: 2-space indent, single quotes, LF.
- **Unit tests and coverage floors.** One Vitest run (`npm run coverage`) runs every unit project of `vitest.projects.ts`, which Stryker shares. A file that cannot reasonably meet the floors may be excluded, only after the user approves it, with its reason in `vitest.config.ts`. The Stryker `mutate` list does not follow that exclusion by itself: add it there by hand if the file should not be mutated either. The two already differ: `src/content.config.ts` is excluded from coverage but still mutated.
- **Schemas** (Zod or the like) parse everything that crosses a trust boundary instead of casting it. The parsed type is what the rest of the code sees.
- **dependency-cruiser** builds the import graph of the production code and enforces the import rules. Add a layer rule when a boundary of the design settles, with a comment that says why.
- **osv-scanner** checks every package of the lockfile against the OSV database. Advisories judged harmless (dev-only tools) are listed in `tooling/security/osv-scanner.toml`, each with a reason and an expiry.
- **Knip** finds files, exports and dependencies nothing uses. Files loaded by name rather than imported are declared as entries in `knip.json`.

## Commands

```sh
npm run check                 # the fast gates (check.fast)
npm run check -- --e2e        # the fast gates, then the e2e and browser suites (check.e2e)
npm run check -- --mutation   # Stryker on the files the branch changed (commit first)
npm run check -- --all        # all of it
npm run graph                 # reports/graph/modules.html (people) and deps.txt (agents)
npx vitest run <file>         # one test file: what an agent runs
```

`check` runs the tools one after another (memory is often tight), streams their output, does not stop at a failure, and ends with a summary table. With `CI` set, a tool that is missing fails instead of being skipped. The steps are listed in `tooling/project.config.ts`.

## How to read the results

- **tsc:** each error is `file(line,col): error TSxxxx: message`. Read the first line of each.
- **Biome:** each finding names the rule and the line. For format findings run `npx biome format --write`, not edits by hand.
- **Tests:** on a failure read the one assertion line (expected against received), not the stack trace.
- **osv-scanner, a vulnerability:** upgrade the dependency, or add an `[[IgnoredVulns]]` entry with `id`, `ignoreUntil` (at most three months out) and a `reason`. When an entry expires, re-check it before renewing: never renew blindly.
- **Knip:** a finding is either dead code (delete it) or a file used in a way Knip cannot see (declare it in `knip.json`). Check a flagged item before deleting it.
- **dependency-cruiser:** a violation names the rule and the `from → to` edge. Fix the import, not the config. A `no-circular` violation is a real cycle: move the shared piece to a third file. Orphan warnings print but never fail.
- **Comment ids:** say the reason in words instead of the task or document name.
- **Budget or timing tests:** re-run once on a busy machine. A real regression repeats.

## Stryker

Mutation testing changes the code in small ways (a `<` becomes `<=`, a condition becomes `true`) and runs the tests against each change. A change no test notices is a survivor: a gap in the tests.

- **Levels** (`mutation.level` in `tooling/project.config.ts`): `off` (CI runs no Stryker by itself; a small site or a prototype. A run on request still works: `mutation-branch.yml`, or `node scripts/stryker-changed.ts --run --even-if-off` locally), `diff` (the files each pull request changed, scored on the PR), `full` (diff, plus a nightly whole-repo run in shards).
- **Groups** (`mutation.groups`): each source file belongs to the first group whose prefix matches. A group runs only the tests in its Vitest config, so a run stays short. Split a group when its nightly shard passes about 60 minutes: by folder, or by file when one file dominates.
- **Isolation:** every run goes through `scripts/stryker-run.mjs`, which exports `HEAD` to a temp folder with no git repository above it, shares `node_modules` through links, and refuses to copy results back if the main checkout's branch, refs, config or packages changed during the run. `.githooks/reference-transaction` refuses any ref change while a Vitest or Stryker run is going.
- **Floors:** 75 for the changed set and the whole run, 80 per changed file. `tooling/mutation-waivers.json` can lower one file's floor, with a reason and the change that classified its survivors. Never lower a floor to make a run green: kill the survivors with tests.
