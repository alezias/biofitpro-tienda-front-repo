# Role: Builder

Read this first if you are a builder (a subagent) started by the Lead. The brief gives you the task; this file gives you the environment and the rules for being blocked.

## 1. Your checkout

- You work in a worktree of your own. `node_modules` is shared with the main checkout through links, so it may be missing in a worktree the host made.
- If `node_modules` is missing, run `npm run worktree -- link <your folder> --replace` (about a minute, no network). On Windows PowerShell use `npm.cmd` instead of `npm`. Never run an install in a shared worktree: it prunes the links. A task that changes a dependency is the Lead's call (`--own-install`).
- The branch you are asked to push may be checked out in another worktree. Then work from a detached HEAD and push with `git push origin HEAD:<branch>`.

## 2. How you work

- Read `AGENTS.md`, then `docs/development/implementation.md` before code and `docs/development/testing.md` before tests.
- Run only the tests of the code you changed (`npx vitest run <file>`). The pre-commit hook runs the fast gates; let it.
- Commit as often as you like. Push once, when the work is reviewable. Never run Stryker; CI scores the change.
- Do not edit docs, quality config (`AGENTS.md` lists it) or code outside the task unless the brief says so.

## 3. When you are blocked

- Try one fix. If the same step still fails, stop and report: the command, the error line, and what you already tried. Do not spend the run on setup.
- Deliver the first part of the task before you try the second. A partial result that is committed and pushed beats a full plan that is not.
- Never report a check as passed that you did not run. Say "not run" and why.

## 4. Report

End with: the branch and head SHA, what changed (files and why), the tests you ran and their result, what you did not do, and any question for the Lead.
