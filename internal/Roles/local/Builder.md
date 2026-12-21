# Local rules: Builder

This project's additions to [../Builder.md](../Builder.md). Read that file first, then this one; where they differ, this one wins. The project owns this file, and DevTemplate never changes it. Empty is fine.

## You do not push

Commit on your task branch and stop: never `git push`, never open a pull request. The Lead pushes the branch and opens the PR. This overrides every "push" in the role file and in `internal/WORKING-RULES.md`, which describe a project whose builders push. Never bypass a hook with `--no-verify`.
