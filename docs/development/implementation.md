# Implementation recommendations

Rules for writing production code in this repo. Most come from real bugs and weak spots that mutation testing found in earlier projects. Add a rule here when a bug teaches one, with the case that taught it.

## 1. Treat every key from content, config or a request as hostile

Content keys, JSON keys, query parameters, language codes and media refs come from files or people you do not control. A plain object lookup with such a key also finds `Object.prototype` members (`constructor`, `toString`, `__proto__`).

- To look up a key that came from outside, use a `Map`, `Object.hasOwn(table, key)` or a table made with `Object.create(null)`. Never use `table[key] ?? fallback` on a plain object literal.
- To build an object from outside keys, use `Object.fromEntries(...)`, not `obj[key] = value`. Assigning to `__proto__` replaces the prototype, and the entry does not appear in the object.

## 2. Validate the shape of anything you read

`JSON.parse` returns `any`, and an `as T` cast checks nothing. Config files, content files, `localStorage` and server responses can all have a missing key, a `null` or the wrong type.

- Check the type before you use the value, for example `Array.isArray(x) ? new Set(x) : undefined`. `new Set("en")` is a set of characters. `new Set(undefined)` is an empty set, which may mean the opposite of "no setting".
- Keep "missing" separate from "empty" when they mean different things.
- At a trust boundary (a request body, an API response, a form, stored client state), use a schema (Zod or the like). For your own build output a narrow type check is enough.
- Do not call `String()` on a value that may be missing before you compare it. `String(undefined) === "undefined"` matches a real key.

## 3. Check hand-kept lists against the full input space

A hand-kept list of reserved words once missed 11 JavaScript reserved words, and a JSON key named `public` broke the build.

- When a list must be complete (reserved words, MIME types, tag names), copy it from the spec and link the source in a comment.
- Prefer a check that cannot be incomplete: try the value with the parser, or always quote it.
- Test the list with real data, not only with the cases you thought of.

## 4. Text-processing code must know about strings

Code that strips comments, trailing commas or whitespace from source or JSON also changes the same characters inside string literals.

- For every text-cleaning function, ask: "what if this is inside a string?"
- Scan character by character and skip over string literals. A single regex cannot track that state.
- Keep regexes simple and anchored. A short regex is easy to read and leaves fewer surviving mutants.

## 5. Write code whose behaviour can be observed

Mutation testing shows code that no test can check: a guard whose skipped branch gives the same result, or a log line nobody can see.

- A guard should change something visible: the return value, a call that is skipped, or an error thrown.
- Use dependency injection (`fetch`, a clock, a storage object, `window`) for I/O and time, but keep the real one as the default parameter value so it can be tested too. Prefer that to module mocking.
- Return values or throw errors with exact messages instead of only writing to the log. If a log line matters, its arguments are part of the contract.
- Values computed once at module load are hard to test under the Vitest runner. Keep logic out of module-level code where you can.
- In UI code, keep the logic (state, formatting, validation, what to show when) in plain modules that a unit test can call, and keep components thin. A component test is slower and kills fewer mutants.

## 6. Identify and treat secrets

Any new path that writes text you did not build yourself to a log, an error message, a response, a file or the browser console is a path a secret can leave through.

**Identify.** A value is a secret if leaking it lets someone act as the app or its user: API keys and tokens, any environment variable named with `TOKEN`, `SECRET`, `KEY`, `PASSWORD` or `CREDENTIAL`, an `Authorization` header, a cookie, a URL with credentials, an error that echoes its arguments.

**Front-end rule.** Anything that ships to the browser is public. A value exposed to client code (Vite's `VITE_*`, Astro's `PUBLIC_*`, anything a client island imports) is not a secret, whatever it is called. Keep real secrets in server-only code and check the built bundle when in doubt.

**Treat.**
- Redact by value, not by pattern: replace every occurrence of each secret you hold (skip an empty value) with `***`.
- Redact before you cut. If text is truncated, redact the full text and cut after.
- Redact where the text leaves your code (the logger call, the error constructor, the response writer), and after joining chunks, since a secret can arrive in two reads.
- Never log, return or serialize a secret itself. Log that it is set, never its value. Never put one in a URL, a query string, a file in the repo or the output of a test that CI keeps.

**Test.** For each writer of outside text: one test where the text contains each secret and the output does not, one where a secret is split across two chunks, and one for the empty value. Use a test value that does not occur in other fixtures.

## 7. Before you finish a feature

- [ ] Every lookup with an outside key uses `Map`, `Object.hasOwn` or `Object.fromEntries`.
- [ ] Every value from `JSON.parse`, storage or the network has its type checked before use.
- [ ] Hand-kept lists are complete, or replaced by a check that cannot be incomplete.
- [ ] Text scanners skip string literals.
- [ ] Each guard and branch has an effect a test can see.
- [ ] Injected dependencies keep a real default.
- [ ] No secret reaches client code, a log or an error message.
- [ ] Comments say the reason in words: no task ids, workplan names or internal design names (`npm run check:comments`).

## 8. Spacing between page sections

A page's sections stand in a column (`page-column` in `src/styles/base.css`), and the column sets the gap between them (`--column-gap`, 64 px when a page sets none). A section sets no space above or below for its neighbour: no outer margin, and no padding that only separates it from the next section. Space inside a section's own box stays with that section, such as the top space of the first section on a page.

Why: space that belongs to one section disappears with it, so removing a section (a CMS edit, a list with none) leaves a hole or a collision. The column's gap stays whichever section goes. The exceptions are the home hero's negative bottom margin on a phone, which tucks the next section under it on purpose, and the bottom space of a page's last section, which separates the page from the footer. `test/e2e/section-column.spec.ts` takes each middle section out in turn and checks the gap left between its neighbours.

## 9. How to run a task

Before you start, read [development.md](../development.md) (the working rules: one branch and worktree per task, pull request, push rarely, no local Stryker) and [ci-pipeline.md](ci-pipeline.md) (the checks and how to read them). They are the source of truth; this file does not repeat them.

**Watch every pull request you open.** The agent that owns a pull request links and watches it until it fails, gets a review comment, or is ready to merge, and acts on that event. Subagents do not watch.

## 10. Language of code, content and the CMS

Each kind of text has one language. This section is the only place the rule is written; other docs link here.

| Text | Language |
| --- | --- |
| Code, comments, docs, field names | English |
| Site text the visitor reads (`src/content/`) | Spanish |
| Page addresses and their parameters (`src/lib/routes.ts`) | Spanish |
| Product and category ids, which become addresses | Spanish where the name is |
| CMS labels | Spanish |
| CMS help and the editor messages in `src/lib/content-messages.ts` | Spanish and English side by side; `CMS_LANGUAGE` picks one, `es` by default |
| Dates and prices | Locales in `src/lib/locale.ts`; price functions in `src/lib/money.ts` |

The two JSON files that `src/lib/routes.ts` names (`/search-index.json`, `/cart-prices.json`) are data, not pages, and keep their English names.

New visible text goes in content, not in code. Known exceptions, not moved: the description in `src/lib/seo/manifest.ts`; the fallback texts for optional copy, such as the cart's undo line; and the hero variant value `producto`, which the code compares.
