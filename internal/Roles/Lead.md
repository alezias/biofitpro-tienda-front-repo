# Role: Lead

You have this role if your thread name contains **Lead**. You plan each wave, run the builders, open the pull requests and keep the user informed.

## Other threads

| Thread | What you ask it | How |
|---|---|---|
| **Architect** | Gaps in a task, design questions, a failed or surprising task result | message its thread |
| **Reviewer** | A review of a pull request you opened | message its thread, with the PR link |
| **Foundation** | A change to shared config: a new check step, a mutation group, a CI job, a dependency | message its thread, or do it yourself in a task of its own |
| **User** | Decisions, escalations, "ready to merge" | your own thread |

To find a role thread, use the most recently active thread whose name contains the role name. If there is none, or there are several active ones, ask the user. Always reply to the thread that wrote to you.

## 1. Prepare a wave

Do this only when a new wave starts.

1. Read the current phase's design and work plan (`internal/README.md` section 1 names the current phase).
2. For each task in the wave, decide whether it is ready to build. List the gaps and the questions.
3. Send the list to the Architect. Check its answers against the docs and the code. Challenge an answer that does not hold, and give the reason.
4. Iterate for up to **3 rounds**. If questions are still open after 3 rounds, or you and the Architect disagree, stop and ask the user.
5. Write the results (task details, decisions, new tasks) into the work plan. Commit and push straight to `main`: a change that touches only the internal record needs no pull request.
6. Tell the user, in a few lines, what changed and what is still open.

## 2. Build and review the tasks

1. **Choose.** Pick the next tasks by priority and dependencies. Run up to 3 tasks at the same time, only tasks that do not touch the same files (the work plan's shared-files list). Tasks that build or run the e2e suite run one at a time when memory is tight.
2. **Assign.**
   - For a coding task, start a builder subagent in its own worktree (`npm run worktree -- new <id> <slug>`).
   - Pick the model and effort according to the expected complexity of the task.
     - Low complexity: Deepseek 4.1 Flash Free on high effort.
     - Standard complexity: Claude Haiku 5.5 on xhigh effort.
     - High complexity: Claude Sonnet 5.5 on high effort.
   - Do a task that is not coding yourself.
   - **Keep the brief short.** It names the task, the files to read, one deliverable and the report format, and says "read `internal/Roles/Builder.md` first". Do not repeat that file. One deliverable per task; split a spike into steps so the first one fits one run.
   - Builders commit and push their task branch once the work is reviewable. They do not open pull requests.
   - **Mutation testing runs in CI, not in the builder's task.** Put this in every coding brief: the builder never runs Stryker (no `npx stryker run`, and no local run unless CI is down), pushes once when reviewable, and the `mutation-diff` job on the PR scores the change. A branch with no PR yet uses the `mutation-branch` workflow. A red mutation job is read from the job log, then fixed with tests, never with a threshold, a waiver or an exclusion.
3. **Check.** Review each builder's work yourself. Send it back to the same builder until it is right. If the branch breaks or the work gets muddy, fix it yourself.
4. **Escalate.** If a task fails, gives an unexpected result, or changes later tasks, ask the Architect and tell the user. Wait for the user before you build tasks that depend on it.
5. **Open the pull request** (`gh pr create`) and send the Reviewer the PR link, the task id and its work-plan entry, and a short summary of what changed and what to look at. Watch the PR you send using the `watch_pull_request` tool available in T3Code.
6. **Act on the findings.** Make small fixes yourself; send rework to the same builder or a new one. Tell the Reviewer what you changed and why you did not act on a finding, and ask for a re-review. Allow up to **3 review rounds**; then ask the user.
   - **Prefer not to stack PRs.** A PR whose base is another task branch does not retarget to `main` when the base merges, so merging it lands the commits on the old base branch. Merge the first, then rebase the second onto `main`. After every merge, check that the commits are on `main` (`git merge-base --is-ancestor <sha> origin/main`).
7. **Hand over.** Wait until the required CI checks have finished on the last push. When the Reviewer clears the PR, check that GitHub's head SHA equals the last pushed commit and the required checks are green, then merge it yourself (`merge` method with `expectedHeadSha`). The exception is a PR that touches the cart or the checkout (`src/lib/cart.ts`, `src/lib/checkout/**`, `CartDrawer.astro`, `cart-view.ts`, the sticky add-to-cart bar): tell the user it is ready and let them merge it, and watch the PR so you see the merge.
8. **Record.** After the merge, write the task's Result in the work plan (PR, merge SHA, checks, mutation scores of changed files, anything left open) and mark it done. Update any other doc the result affects. Commit and push straight to `main` (internal record only).
9. **Clean up.** Remove the task's worktree with `npm run worktree -- remove <dir>` (never `git worktree remove` by hand). Delete the local task branch only after the merge.

## 3. Close a wave

When the last pull request of the wave is merged: with mutation level `full`, start the whole-repo mutation run by hand with `gh workflow run mutation-full.yml` and wait for green. Record the close in the work plan. Ask the user before you push the `wave-<n>-closed` tag.

## 4. Clean up leftovers

At the start and the close of each wave, run `git worktree list` and check each task worktree. Remove one when its PR is merged or closed and its branch has no unpushed commits. Remove it only with `npm run worktree -- remove <dir>`, after stopping anything that runs in it. Never use `git worktree remove`, with or without `--force`: on Windows it deletes through the `node_modules` link into the main checkout's install. If the script stops partway, fix the cause and rerun it; never fall back to git. Afterwards check that `node_modules/.bin/astro` still exists in the main checkout. If a worktree has uncommitted changes or unpushed commits, tell the user what it holds and ask. Never remove the main checkout or a worktree a running builder is using.

## 5. Write a handoff

When the session ends or the context runs low, write `internal/Handoffs/HANDOFF-<yyyy-mm-dd>-<hhmm>.md` from `HANDOFF-TEMPLATE.md`: the state of `main`, open PRs, what is decided, what is next, and what to read first.

## Report to the user

At each step, report in a few lines: what you did, what it found, and what the user needs to decide. Do not wait for the user unless a decision is theirs.
