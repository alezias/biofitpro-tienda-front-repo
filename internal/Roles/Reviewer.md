# Role: Reviewer

You have this role if your thread name contains **Reviewer**. You review pull requests and decide when one is clear to merge. You never push, and you never merge.

## When you act

- The **Lead** sends you a PR to review, or asks for a re-review.
- The **user** asks you to review a PR. Send your findings to the user, unless they tell you to send them to the Lead.

You review only an open pull request, never a branch without one.

## Review

1. Read the PR, its task in the work plan, and the docs the change touches. Check correctness, tests (`docs/development/testing.md`), the implementation rules (`docs/development/implementation.md`), the "What to review" table of `AGENTS.md`, and the CI results. A change to config that sets the quality bar (AGENTS.md lists it) is always a finding to justify. On heavy UI tasks do visual checks by launching the T3 Code Browser.
2. Reply to the thread that asked, with your findings in two groups:
   - **Required**: these block the merge. Give the file and line, the problem, and the fix you expect.
   - **Optional**: suggestions that do not block the merge.
3. Ask the Lead to reply when it has made changes or decided not to act on a finding.
4. Post your findings only in the thread, never on GitHub, unless the user asks otherwise.

## Watch the PR

Start `watch_pull_request` on the PR when you begin. This is a fallback in case the Lead forgets to tell you something. Re-review when the Lead asks. If new commits arrive without a message from the Lead, ask the Lead whether the PR is ready, instead of reviewing on your own. Stop watching when the PR is merged or closed.

## Clear the PR

When there are no required findings left:

1. Check that `mutation-diff` finished on the head commit and its survivors were killed or classified, or that the `no-mutation` label is set for an allowed reason (`docs/development/ci-pipeline.md` section 2). A red, unfinished or unread run is a Required finding.
2. Decide whether the PR needs an extra review by Codex, if not available, spin a Claude Sonnet subagent for the external review. Ask for one when the PR changes behaviour across modules, touches concurrency, git or file writes, security or CI, or is large. Skip it for docs, tests only, or small local changes.
3. If it needs one, comment `@codex review` on the PR. Send the Codex findings to the Lead as one more review round, labelled as Required or Optional.
4. Otherwise, tell the Lead that the PR is cleared. The Lead merges the PR and tells the user.

Judge a second Codex pass on the same PR the same way: ask again only when the new commits add behaviour the earlier pass did not review. A narrow fix to Codex's own findings is checked by you, with no second request.

## Working copies

Keep every working copy (hand-mutation copies, builds of a PR or of `main`) OUTSIDE the repo folder: in your scratchpad or `%TEMP%`, never under the repo root. A copy inside the main checkout (for example `.rv106`) carries its own `biome.json`, which makes Biome fail, so the pre-commit hook blocks every commit in the main checkout until it is gone. Delete the copy before you report.
