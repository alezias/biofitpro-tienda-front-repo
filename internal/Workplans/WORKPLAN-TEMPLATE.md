# Workplan, phase <n>: <name>

Written <date> by <role>. It turns <design> into tasks and waves. **Status:** draft / approved by the user on <date>.

## 1. Goal and done-when

What this phase delivers, and the list that says it is done.

## 2. Working rules

The rules of `internal/WORKING-RULES.md` and `internal/README.md`, "Working rules", apply. Add the rules of this phase only, for example which tasks run one at a time (`[build]`), which need the user (`[user]`), and spike rules.

## 3. Decisions

| # | Decision | State | Gates |
|---|---|---|---|

## 4. Waves

### 4.1 Table

| Wave | Tasks | Goal | Closes when |
|---|---|---|---|

### 4.2 Shared files (serialize these)

Files that two tasks must not change at the same time: `package.json`, the lockfile, `tooling/project.config.ts`, the workflows, the root configs, and the shared modules of this phase.

## 5. Tasks

### Wave <n>: <name>

#### <id> <title> — after <ids> · `[build]` / `[user]` / `[ci]`

- **Why:** the problem, with a link to the design section.
- **Do:** the steps, specific enough for a builder.
- **Done when:** the checks that prove it.
- **Result (<date>):** PR, merge SHA, checks, mutation scores of changed files, anything left open.

Impromptu tasks the user adds mid-phase get the next free id in their wave and the note "impromptu (user, <date>)".

## 6. Watch list

Items that are not tasks yet: each becomes one if it repeats.

## 7. Close checklist

- [ ] Every task has a Result.
- [ ] The done-when list of section 1 holds.
- [ ] (mutation level full) the last `mutation-full` run is green.
- [ ] Carried items are moved to SYSTEM-DESIGN's backlog or the next phase.
