# BioFitPro EC: internal record

Start here. This page maps the internal documents, says which one is the authority, and holds the working rules that apply to every phase. Public docs (how to develop, the quality gates, the CI) are in `docs/`; this folder holds planning, designs, work plans, roles and handoffs.

**Where this folder lives.** Since 2026-12-21 it is its own private repo, `alezias/biofitpro-tienda-front-internal`, cloned into `internal/` of the project checkout (git-ignored in the project repo, so it never reaches the public one). Commit and push it from inside `internal/`; it has its own `main`. Two folders came over from the project repo then: `Client-handoff/` (the design and page inputs that were `docs/handoff/`, except `catalog/`, which the import script reads and stays public) and `Designs/BUILD-BRIEF.md` (was `docs/BUILD-BRIEF.md`). Older notes may still cite the old paths.

## 1. Document map

```text
 Designs/SYSTEM-DESIGN.md ─────── the authority: what we build and why, all phases,
   │                               decision log, roadmap, later-phase backlog
   ├─ Designs/PHASE-<n>-DESIGN.md  phase design, only where a phase needs one
   └─ Workplans/WORKPLAN-PHASE-<n>.md   steps and tasks of one phase, with each task's Result

 Roles/            what each agent role does and how roles hand work to each other
                   (Roles/*.md and WORKING-RULES.md are managed by DevTemplate; Roles/local/ is ours)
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
| Rules and commands for every phase | `WORKING-RULES.md`, this file ("Working rules") and the public `docs/development.md` |

**Current phase:** 1, the storefront (`Designs/PHASE-1-DESIGN.md`, `Workplans/WORKPLAN-PHASE-1.md`), started 2026-12-16. As of 2026-12-18 waves 1 to 7 are merged (see the results table in the work plan); the CMS hookup (3.4a) and the deploy (3.5a) are open. Update this line when a phase opens or closes.

## 2. Working rules

The rules every phase follows are in [WORKING-RULES.md](WORKING-RULES.md); DevTemplate manages that file, so do not edit it. This project's own rules are below. They win where they differ.

- **One branch per task, one worktree per branch.** A task lives on `task/<id>-<slug>`, cut from `main` (`npm run worktree -- new <id> <slug>`). Task ids look like `1.2a`; a follow-up gets a new id, never a suffix. The Lead pushes the branch and opens the pull request; builders commit locally and do not push (`Roles/local/Builder.md`).
- **Reserved pull requests.** The Lead merges a cleared PR with green checks, except these, which the user merges: a PR that touches the cart or the checkout (`src/lib/cart.ts`, `src/lib/checkout/**`, `CartDrawer.astro`, `cart-view.ts`, the sticky add-to-cart bar, and the shared `src/lib/ui/drawer.ts`), and a PR that changes `.github/workflows/*` or the role files (`internal/Roles/`, `internal/WORKING-RULES.md`). The Lead tells the user when such a PR is ready and watches it.
- **Remove a worktree only with the script.** A linked worktree's `node_modules` holds junctions into the main checkout's, and `git worktree remove` (with or without `--force`) deletes through them: the shared packages are lost for every worktree (measured 2026-12-17, Git 2.53 on Windows). So:
  1. Stop what runs in the worktree (dev server, vitest, the builder's shell; finish or stop its thread).
  2. From the main checkout: `npm run worktree -- remove <worktree dir>`. Never `--force`, never `git worktree remove`, never the main checkout's path.
  3. If the script stops partway (usually a locked file), fix the cause and run `remove` again; never fall back to git.
  4. Do not archive or delete a T3 thread whose worktree is still linked until step 2 is done.
  5. Check main afterwards: `node_modules/.bin/astro` exists and `npx astro --version` runs. Repair: `npm install --no-audit --no-fund` in the main checkout (`npm rebuild --ignore-scripts` is enough only when just `.bin` is missing).
- **Stages and waves.** A stage is a step of the brief or of DevTemplate's PLAYBOOK (stage 0 bootstrap, and so on). A wave is a group of tasks inside a work plan, chosen freely by the plan; it need not match a stage.

## 3. Models

The Lead picks the model of each builder by complexity; the rule the user set is in `Roles/local/Lead.md`, "Builder model" (low: Deepseek 4.1 Flash Free on high; standard: Claude Haiku 5.5 on xhigh; high: Claude Sonnet 5.5 on high). Reviews and audits use the Reviewer and Architect threads.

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
