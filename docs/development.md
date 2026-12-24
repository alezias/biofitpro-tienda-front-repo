# Development

How to work on BioFitPro EC. Agents read [AGENTS.md](../AGENTS.md) first; it points here.

## The rules in one page

- **Strict TypeScript.** Explicit types where inference does not give them; no `any` outside tests. Infer or import types instead of writing them again.
- **Node runs `.ts` directly** for scripts and tooling (type stripping: no `enum`, no `namespace`, imports use the `.ts` extension). The app is built by Astro; `tsc` only type-checks.
- **LF line endings** in every file. `.gitattributes` and `.editorconfig` enforce it; if a diff shows a whole file changed, check for CRLF first (`git diff --ignore-cr-at-eol --stat`).
- **One test file per source file** (`foo.test.ts` next to `foo.ts`), with Vitest. Glue with top-level side effects is covered end to end and left out of the coverage floors.
- **Pass dependencies in** (`fetch`, a clock, storage, `window`) instead of module mocking.
- **Comments:** brief but thorough, on every exported function and module. Say the reason in words: no task ids or internal document names (`npm run check:comments` gates it).
- **Keep changes focused.** The smallest complete change that follows the existing patterns. No unrelated refactoring, no new dependency without a clear benefit.

The detailed rules: [implementation](development/implementation.md) and [testing](development/testing.md). The checks that guard a change: [quality tooling](development/quality-tooling.md) and the [CI pipeline](development/ci-pipeline.md). The reasons behind the design: [decisions](decisions.md).

## Set up

```sh
npm install                                 # once
git config core.hooksPath .githooks         # once per clone: pre-commit, pre-push and the test tripwire
winget install Gitleaks.Gitleaks            # the pre-commit hook needs it
winget install Google.OSVScanner            # optional locally; CI installs it
```

Node 26 (`.node-version`) and git.

## Run things

```sh
npm run dev                   # the dev server
npm run build                 # the production build
npm run check                 # the fast quality gates (-- --e2e adds the e2e suites, -- --all adds mutation)
npx vitest run <file>         # the tests of the code you changed: what an agent runs
npm run graph                 # module graph: reports/graph/modules.html and deps.txt
npm run lighthouse            # speed, accessibility and SEO scores of the live site (after a release; needs Chrome)
```

When you change code, run the tests for that code, not the whole suite.

## Environment notes

- **Windows 11 is the dev machine; CI is Linux.** Linux runs on every change; Windows and macOS get a weekly unit run.
- **Astro detects AI agents** and backgrounds `astro` commands. From an agent, unset the markers: `env -u AI_AGENT -u CLAUDECODE -u CLAUDE_CODE_ENTRYPOINT -u CLAUDE_CODE_CHILD_SESSION -u CLAUDE_AGENT_SDK_VERSION <cmd>`. A person in a terminal does not need it.
- **The build folder must be inside the workspace.** Prerendering resolves packages from `node_modules`; a build in the OS temp folder fails.
- **Memory can be tight.** Avoid parallel installs and builds. Measure private memory, not working set, because Windows trims the latter.
- **npm 11 blocks install scripts** unless approved (`npm install-scripts approve <pkg>`).
- **`localhost` may resolve to IPv6** for servers started without `HOST=127.0.0.1`. Use matching hosts when polling.
- **PowerShell blocks `npm.ps1`** under some execution policies: use `npm.cmd`.
- **Python** is `py` or `python`; `python3` is the Microsoft Store placeholder. Prefer Node for project scripts.

## Gotchas already hit

Add one line here for every environment or framework surprise that cost more than a few minutes, with the fix.

## Staging

`staging` is a permanent branch that collects a wave of tasks so the whole wave can be tested on one preview before it goes live. Cloudflare builds it as a preview (a branch other than `main`), never on the live domain; a preview build writes `noindex` on every page and a `robots.txt` that disallows everything (`isPreviewBuild`, which reads `WORKERS_CI_BRANCH`). Every WhatsApp button of a preview build opens the test number, `593986424406`, so an order can be sent from it without writing to the store; the phone card, its call link and the search data keep the store's phone. A build of `main` that would use the test number fails, and the version already published stays up.

1. A task PR targets `staging` (`gh pr create --base staging`). The worktree is cut from `main`; if the task needs work already on `staging`, run `git rebase origin/staging` in the worktree first.
2. Merge each cleared PR into `staging` and test the combined result on its preview link.
3. Release with one PR from `staging` into `main` and a merge commit (the repo allows no other kind). Never rebase or force-push either branch; rulesets block it.
4. Bring `staging` level again, without force: `git fetch origin && git switch staging && git merge --ff-only origin/main && git push`. A fix that went straight to `main` is merged into `staging` the same way before the next release.
5. CI runs on every pull request, whatever its base. A push to `staging` runs nothing; to check the combined branch run `gh workflow run ci.yml --ref staging`. The mutation job of a PR into `staging` compares with `origin/main`, so it also scores the files of tasks already on `staging`.
6. **`main` moves without `staging`** (the CMS publishes there; a hotfix goes there). Before you test a wave on the preview, merge `origin/main` into `staging` with a merge commit (no rebase), so the preview shows the live content and the release PR has no surprise conflicts. A hotfix goes to `main` by its own PR, then the same merge into `staging`. After a release, `main` contains `staging`, so the fast-forward in step 4 always works.
7. **CMS timing.** The CMS bundle is rebuilt at the release (after the `staging` to `main` merge), not when a task merges into `staging`. Until then the CMS edits `main` against `main`'s schemas. The release PR's CI builds the merge result, so it is the safety net when a schema change on `staging` meets content the CMS wrote.
8. **The release PR** body lists the tasks, the reserved files they touch, the schema changes that need a CMS bundle rebuild, and the preview link. It needs green checks and the owner's test on the preview; no full review pass, since each task was reviewed (a short integration review only when the main-into-staging merge conflicted or two tasks touched the same files). Set the `no-mutation` label on it, with the reason "each task scored against staging", or the job re-scores the whole wave.

## Worktrees

One task, one branch `task/<id>-<slug>`, one worktree next to the repo (`../biofitpro-store-wt/<id>`), sharing the main checkout's packages through links. The main checkout stays on `main`.

```sh
npm run worktree -- new 1.2a my-change                # branch from main, worktree, shared node_modules
npm run worktree -- new 1.2a my-change --own-install  # for a task that changes package.json or the lockfile
npm run worktree -- link <dir> [--replace]            # refresh the links in <dir> (the folder is required); --replace first removes <dir>'s node_modules, if it has the marker
npm run worktree -- remove <dir> [--force]            # unlink, check that no link is left, delete the folder, prune git's record; keeps the branch
```

- **Do not install inside a shared worktree.** On npm 11 the `preinstall` guard runs too late to stop it. An installed `node_modules` has no marker, so `link` and `link --replace` refuse it. `remove` deletes it only once no link is left in the folder.
- **A dependency change gets `--own-install`.** `link` refuses when a worktree's dependencies differ from main's.
- **Remove a worktree with `remove`,** never with `git worktree remove`, with or without `--force`: git deletes through a junction it meets, which can delete the main checkout's packages. `remove` refuses the main checkout and any folder that git does not list as a worktree of this checkout. It unlinks the packages, refuses if a link is still in the folder, deletes the folder with `fs.rmSync`, and then runs `git worktree prune`. `--force` skips only the uncommitted-changes check.
- A `node_modules` without the marker is never unlinked by the script. A worktree made with `--own-install` has such a `node_modules`: `remove` deletes it with the rest of the folder once its scan finds no link, and refuses, listing the links, if it finds any. If `remove` stops on a locked file, close what holds it and run `remove` again. If it stopped after it had deleted part of the folder, rerun it as `npm run worktree -- remove <dir> --force`: git now sees the deleted files as uncommitted changes. `--force` skips only that check; a link still in the folder is refused as before.
- A checkout with a git-ignored `internal/` folder (a private internal repo) gets a link to it in each worktree.
