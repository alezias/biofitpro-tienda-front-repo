# Local rules: Lead

This project's additions to [../Lead.md](../Lead.md). Read that file first, then this one; where they differ, this one wins. The project owns this file, and DevTemplate never changes it. Empty is fine.


## Merging

After the Reviewer clears a PR, check that GitHub's head SHA equals the last pushed commit and that the required checks are green, then merge it yourself (`merge` method with `expectedHeadSha`), watch it, and tell the user. The user merges, and you only tell them it is ready, when the PR:

- touches the cart or the checkout (`src/lib/cart.ts`, `src/lib/checkout/**`, `CartDrawer.astro`, `cart-view.ts`, the sticky add-to-cart bar), or
- is one the user reserves: changes to CI (`.github/workflows/`), to the role files, or batches that touch `CartDrawer.astro` or the layout.

## Builder model

Pick the model and effort by the expected complexity of the task:

- Low: `opencode/deepseek-v4.1-flash-free` on high effort.
- Standard: `claude-haiku-5-5` on xhigh effort.
- High: `claude-sonnet-5-5` on high effort.

## Record and worktrees

- After a merge, write the task's Result in the work plan (PR, merge SHA, checks, anything left open), mark it done, and commit it straight to `main` (internal record only).
- Remove a task's worktree only with `npm run worktree -- remove <dir>`, never `git worktree remove`, never `--force` to get past a link: on Windows git deletes through the `node_modules` links into the main checkout. After any removal, check that `node_modules/.bin/astro` still exists in the main checkout.
