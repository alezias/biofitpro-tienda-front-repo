# BioFitPro EC: system design

The authority on what we build and why, across phases. A phase design or work plan that disagrees with this file is fixed, or this file gets a new decision (ask the user first).

**Status:** draft. Update this line when the user approves it.

## 1. What it is, in one paragraph

## 2. Users and their main tasks

## 3. Scope: in, out, later

## 4. How it works

Step-by-step overview with a plain-text diagram: the parts, what each one owns, how data flows between them.

```text
```

## 5. Stack and why

| Choice | Reason | Alternatives considered |
|---|---|---|

## 6. Boundaries

The rules the code must keep (they become dependency-cruiser rules): what may import what, what runs in the browser, where secrets live.

## 7. Quality bar

Mutation level (off, diff, full; `off` still allows a run on request), browsers and devices supported, performance budgets, accessibility target.

## 8. Roadmap

| Phase | Goal | Done when |
|---|---|---|

## 9. Decision log

Numbered, never renumbered. A decision that a code comment may cite also goes to the public `docs/decisions.md`.

1. **D1** ... (date, who decided, why)

## 10. Backlog for later phases

Work decided for a later phase, and known issues to carry, until that phase gets its plan.
