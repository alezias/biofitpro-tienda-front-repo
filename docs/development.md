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
npm run build:demo            # the demo store's build, into demo/dist ("The demo store")
npm run check                 # the fast quality gates (-- --e2e adds the e2e suites, -- --all adds mutation)
npx vitest run <file>         # the tests of the code you changed: what an agent runs
npm run graph                 # module graph: reports/graph/modules.html and deps.txt
npm run lighthouse            # speed, accessibility and SEO scores of the live site (after a release; needs Chrome)
```

When you change code, run the tests for that code, not the whole suite.

## Environment notes

- **Windows 11 is the dev machine; CI is Linux.** Linux runs on every change; Windows and macOS get a weekly unit run.
- **Astro detects AI agents** and backgrounds `astro` commands. From an agent, unset the markers: `env -u AI_AGENT -u CLAUDECODE -u CLAUDE_CODE_ENTRYPOINT -u CLAUDE_CODE_CHILD_SESSION -u CLAUDE_AGENT_SDK_VERSION <cmd>`. A person in a terminal does not need it.
- **The build folder needs `node_modules` above it.** Prerendering resolves packages from there; a build in a bare OS temp folder fails (the demo build installs its own there).
- **A host may restore a build cache.** Cloudflare keeps Astro's content cache between builds, so an entry can come back without a field you just added to its schema, and the build fails or renders wrong there only. Read a new field with a fallback (`entry.data.tags ?? []`), or clear the build cache once after the change.
- **Memory can be tight.** Avoid parallel installs and builds. Measure private memory, not working set, because Windows trims the latter.
- **npm 11 blocks install scripts** unless approved (`npm install-scripts approve <pkg>`).
- **`localhost` may resolve to IPv6** for servers started without `HOST=127.0.0.1`. Use matching hosts when polling.
- **PowerShell blocks `npm.ps1`** under some execution policies: use `npm.cmd`.
- **Python** is `py` or `python`; `python3` is the Microsoft Store placeholder. Prefer Node for project scripts.

## Gotchas already hit

Add one line here for every environment or framework surprise that cost more than a few minutes, with the fix.

## Staging

`staging` is a permanent branch that collects a wave of tasks so the whole wave can be tested on one preview before it goes live. Cloudflare builds it as a preview (a branch other than `main`), never on the live domain; a preview build writes `noindex` on every page and a `robots.txt` that disallows everything (`isPreviewBuild`, which reads `WORKERS_CI_BRANCH`). Every WhatsApp button of a preview build, and of the CMS preview (`CMS_PREVIEW`), opens the test number, so an order can be sent from it without writing to the store. The test number is `testPhone` in `settings/whatsapp`; empty, it is the constant `593986424406` in `src/lib/settings/whatsapp-phone.ts`. What the pages show, the phone card, its call link and the search data keep the store's numbers. A build of `main` that would use the test number fails, and the version already published stays up.

1. A task PR targets `staging` (`gh pr create --base staging`). The worktree is cut from `main`; if the task needs work already on `staging`, run `git rebase origin/staging` in the worktree first.
2. Merge each cleared PR into `staging` and test the combined result on its preview link.
3. Release with one PR from `staging` into `main` and a merge commit (the repo allows no other kind). Never rebase or force-push either branch; rulesets block it.
4. Bring `staging` level again, without force: `git fetch origin && git switch staging && git merge --ff-only origin/main && git push`. A fix that went straight to `main` is merged into `staging` the same way before the next release.
5. CI runs on every pull request, whatever its base. A push to `staging` runs nothing; to check the combined branch run `gh workflow run ci.yml --ref staging`. The mutation job of a pull request compares with its own base branch, so a PR into `staging` is scored on its own changes only.
6. **`main` moves without `staging`** (the CMS publishes there; a hotfix goes there). Before you test a wave on the preview, merge `origin/main` into `staging` with a merge commit (no rebase), so the preview shows the live content and the release PR has no surprise conflicts. A hotfix goes to `main` by its own PR, then the same merge into `staging`. After a release, `main` contains `staging`, so the fast-forward in step 4 always works.
7. **CMS timing.** The CMS bundle is rebuilt at the release (after the `staging` to `main` merge), not when a task merges into `staging`. Until then the CMS edits `main` against `main`'s schemas. The release PR's CI builds the merge result, so it is the safety net when a schema change on `staging` meets content the CMS wrote.
8. **The release PR** body lists the tasks, the reserved files they touch, the schema changes that need a CMS bundle rebuild, and the preview link. It needs green checks and the owner's test on the preview; no full review pass, since each task was reviewed (a short integration review only when the main-into-staging merge conflicted or two tasks touched the same files). Set the `no-mutation` label on it, with the reason "each task scored against staging", or the job re-scores the whole wave.

## The demo store

A second site built from the same code: Madrugal, an invented coffee store at `madrugal.zirqi.com`, for showing the site to new clients. Only what differs lives in `demo/`, laid out like the site:

| In `demo/` | What the build does with it |
| --- | --- |
| `src/content/`, `src/assets/` | Replaces the store's folder whole; both are required |
| `public/` | Puts each file over the store's (the icons; the fonts and `_headers` are shared) |
| `src/data/settings/sku.json`, `src/styles/theme.css` | Puts each over the store's |
| `wrangler.jsonc` | The demo Worker's settings |

Anything else there, a component or a page among it, stops the build: code belongs in `src/`.

`npm run build:demo` (`scripts/build-demo.ts`) copies the site to a temporary folder, installs the production packages there, puts `demo/` over it and builds. The working copy keeps its content; the result is `demo/dist`. The demo is always a preview (`WORKERS_CI_BRANCH=demo`): `noindex`, a closed `robots.txt`, no analytics, orders to the test number of `demo/`. The build fails, and leaves no `demo/dist`, when the result breaks one of those, names BioFitPro, holds its number, its line of business or its order letters, ships one of its public files or has no styles (`scripts/lib/demo-checks.ts`). CI runs it on every pull request, so a schema change that needs new content has to update `demo/` too. All demo data is invented, and it is public.

### The demo's Worker in Cloudflare

A second Worker on the same repository. In **Workers & Pages**, create it from the repository, then under **Settings** > **Build** ([Cloudflare's monorepo setup](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#monorepos)):

| Setting | Value |
| --- | --- |
| Worker name | `madrugal-demo` (must match `demo/wrangler.jsonc`) |
| Git repository, production branch | this repository, `main` |
| Root directory | `demo` |
| Build command | `cd .. && npm run build:demo` |
| Deploy command | `npx wrangler deploy` |
| Preview command, with preview builds enabled (for `staging`) | `npx wrangler preview` |
| Build variables | `NODE_VERSION` = the number in `.node-version`; `SKIP_DEPENDENCY_INSTALL` = `1` |
| Custom domain | `madrugal.zirqi.com`, set by `routes` in `demo/wrangler.jsonc`; the `zirqi.com` zone must be in the same account |
| Build watch paths | include `*`; exclude `docs/*, src/content/*, src/assets/*` (the demo replaces those two folders, so a CMS publish does not change it) |

No other variable is needed: the script sets the address, the providers and the branch name itself. BioFitPro's Worker keeps its settings. By default Cloudflare builds every Worker of a repository on every push, so a demo-only change also rebuilds BioFitPro's (same output, harmless); to stop that, add `demo/*` to the excluded watch paths of the BioFitPro Worker.

## Worktrees

One task, one branch `task/<id>-<slug>`, one worktree next to the repo (`../biofitpro-store-wt/<id>`), with its own packages. The main checkout stays on `main`.

```sh
npm run worktree -- new 1.2a my-change      # branch from main, worktree, clean install
npm run worktree -- install <dir>           # install the packages of an existing worktree (the folder is required)
npm run worktree -- remove <dir> [--force]  # unlink, delete the folder, prune git's record; keeps the branch
```

- **Every worktree has its own install** (`npm ci --prefer-offline`): one to three minutes and a few hundred MB, mostly from the local cache. Nothing in it links to another checkout, so no install or deletion there can reach the main checkout's packages. Remove a worktree when its branch is merged, to get the space back.
- **A dependency change needs nothing special:** change `package.json` in the worktree and run `npm install` there.
- **A worktree from before this rule** has links into the main checkout. `install <dir>` removes the links, without following them, and then installs.
- **Remove a worktree with `remove`,** never with `git worktree remove`, with or without `--force`: on Windows git can stop partway on a full install, and it deletes through a link it meets. `remove` refuses the main checkout, a folder git does not list as a worktree of this repo, and a locked worktree (`git worktree unlock` first). Without `--force` it also refuses uncommitted changes, a merge or rebase in progress, and a submodule.
- If `remove` stops on a locked file, close what holds it and run `remove --force` again: the partly deleted folder counts as uncommitted changes. Links are still removed first. `--force` also skips the check of `internal/`: if it is a real folder, make sure its work is pushed first.
- `internal/` is a separate repo in the main checkout only. A worktree has no such folder: read it by its absolute path.
