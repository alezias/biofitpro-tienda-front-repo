# Local rules: Lead

This project's additions to [../Lead.md](../Lead.md). Read that file first, then this one; where they differ, this one wins. The project owns this file, and DevTemplate never changes it. Empty is fine.

## Reserved pull requests

The pull requests you leave for the user to merge are listed in `internal/README.md`, "Working rules".

## Builders do not push

A builder here commits locally and does not push or open a pull request; see [Builder.md](Builder.md). You push its branch and open the PR.

## Builder model

The model ids behind the complexity levels of the role file:

- Low: `opencode/deepseek-v4.1-flash-free` on high effort.
- Standard: `claude-haiku-5-5` on xhigh effort.
- High: `claude-sonnet-5-5` on high effort.
