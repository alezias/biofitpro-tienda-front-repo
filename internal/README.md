# BioFitPro EC: internal record

Start here. This page maps the internal documents, says which one is the authority, and holds the working rules that apply to every phase. Public docs (how to develop, the quality gates, the CI) are in `docs/`; this folder holds planning, designs, work plans, roles and handoffs.

**Where this folder lives.** It is tracked in the project repo. A push that changes only `internal/` may go straight to `main` (the `pre-push` hook allows it); anything else goes through a pull request. To make it private before a public launch, see section 6.

## 1. Document map

```text
 Designs/SYSTEM-DESIGN.md ─────── the authority: what we build and why, all phases,
   │                               decision log, roadmap, later-phase backlog
   ├─ Designs/PHASE-<n>-DESIGN.md  phase design, only where a phase needs one
   └─ Workplans/WORKPLAN-PHASE-<n>.md   steps and tasks of one phase, with each task's Result

 Roles/            what each agent role does and how roles hand work to each other
 Guidelines/       internal how-tos (walkthroughs, visual checks, setup notes)
 Handoffs/         session handoffs (history; never edited afterwards)
 Historic/         closed plans and logs kept for the record
```

**Which one wins.** SYSTEM-DESIGN over a phase design, a phase design over its work plan. A disagreement is fixed in the lower document, or, if the higher one is wrong, by a new decision in SYSTEM-DESIGN's log (ask the user first). Decisions that a code comment may cite also go to the public `docs/decisions.md`.

**What goes where.**

| Kind of content | Document |
|---|---|
| A decision that holds across phases | SYSTEM-DESIGN, decision log |
| The design of one phase: contracts, flows, its own decisions | `PHASE-<n>-DESIGN.md` |
| Steps, tasks, status, results of one phase | `WORKPLAN-PHASE-<n>.md` |
| Work decided for a later phase, and known issues to carry | SYSTEM-DESIGN backlog, until that phase gets its plan |
| Rules and commands for every phase | this file and the public `docs/development.md` |

**Current phase:** 1, the storefront (`Designs/PHASE-1-DESIGN.md`, `Workplans/WORKPLAN-PHASE-1.md`), started 2026-12-16. As of 2026-12-18 waves 1 to 7 are merged (see the results table in the work plan); the CMS hookup (3.4a) and the deploy (3.5a) are open. Update this line when a phase opens or closes.

## 2. Working rules

- **Roles.** A thread or agent whose name contains Lead, Architect, Reviewer, Foundation or Builder follows its file in [Roles/](Roles/).
- **Ask before committing to `main`.** Finish, summarize, ask. The exception is a commit the user names in the same message, and internal-record changes that record work or decisions the user asked for (they go straight to `main`).
- **One branch per task, one worktree per branch.** A task lives on `task/<id>-<slug>`, cut from `main` (`npm run worktree -- new <id> <slug>`). Task ids look like `1.2a`; a follow-up gets a new id, never a suffix. Push the branch and open a pull request. The Lead merges a PR once the Reviewer has cleared it and the required checks are green on the last pushed commit; the user merges every PR that touches the cart or the checkout.
- **Remove a worktree only with the script.** A linked worktree's `node_modules` holds junctions into the main checkout's, and `git worktree remove` (with or without `--force`) deletes through them: the shared packages are lost for every worktree (measured 2026-12-17, Git 2.53 on Windows). So:
  1. Stop what runs in the worktree (dev server, vitest, the builder's shell; finish or stop its thread).
  2. From the main checkout: `npm run worktree -- remove <worktree dir>`. Never `--force`, never `git worktree remove`, never the main checkout's path.
  3. If the script stops partway (usually a locked file), fix the cause and run `remove` again; never fall back to git.
  4. Do not archive or delete a T3 thread whose worktree is still linked until step 2 is done.
  5. Check main afterwards: `node_modules/.bin/astro` exists and `npx astro --version` runs. Repair: `npm install --no-audit --no-fund` in the main checkout (`npm rebuild --ignore-scripts` is enough only when just `.bin` is missing).
- **Push rarely.** 2 or 3 pushes per pull request; run the targeted tests first (`docs/development/ci-pipeline.md`, "How often to push").
- **A task is not handed over while a check is red or pending**, `mutation-diff` included (when mutation is on).
- **Stages and waves.** A stage is a step of the brief or of DevTemplate's PLAYBOOK (stage 0 bootstrap, and so on). A wave is a group of tasks inside a work plan, chosen freely by the plan; it need not match a stage.
- **A wave is a milestone, not a branch.** It closes when its last pull request is merged (and, with mutation level `full`, `mutation-full` is green), then the tag `wave-<n>-closed`.
- **Shared files are serialized.** Two tasks that touch the same config or shared module (`package.json`, `tooling/project.config.ts`, the CI workflows, the root configs) do not run at the same time. The work plan lists them.
- **Spikes measure what ships.** A spike's numbers come from the configuration we intend to ship. "Stable under load" is an outcome with N cycles set in the brief. An unexplained native crash is a failed outcome, not a bug to work around.
- **Docs:** plain-text diagrams, concise system-level explanations, step-by-step "how it works" overviews.

## 3. Models

The Lead picks the model of each builder by complexity; the rule the user set is in `Roles/Lead.md`, section 2 (low: Deepseek 4.1 Flash Free on high; standard: Claude Haiku 5.5 on xhigh; high: Claude Sonnet 5.5 on high). Reviews and audits use the Reviewer and Architect threads.

## 4. Environment notes

Machine-specific notes that do not belong in the public docs (local paths, test repos, accounts). The public ones are in `docs/development.md`.

## 5. Running things

The commands are in the public `docs/development.md`. From an agent, run only targeted tests.

## 6. Making this record private

To move `internal/` out of a public repo before launch:

1. Create a private repo, for example `biofitpro-store-internal`, and push the history of this folder to it: `git subtree split --prefix internal -b internal-only`, then `git push <private-remote> internal-only:main`.
2. In the project repo: `git rm -r --cached internal`, add `/internal` to `.gitignore` (no trailing slash, so it also matches a worktree's link), commit through a pull request.
3. Clone the private repo into `internal/`. The pre-commit hook and CI refuse a git-ignored `internal/` that is still tracked, and `npm run worktree` links it into every worktree.
4. If the history must not show the internal record at all, rewrite it before the repo goes public (for example with `git filter-repo --path internal --invert-paths`). That rewrites every commit: do it once, before anyone else clones.
