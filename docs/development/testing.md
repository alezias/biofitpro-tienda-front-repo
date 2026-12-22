# Testing recommendations

Rules for writing tests in this repo. They come from raising a Stryker mutation score from 77% to about 91% in an earlier project. The tools are described in [quality-tooling.md](quality-tooling.md).

A good test fails when the code changes. Line coverage only shows that the code ran. The mutation score shows whether the tests would notice a change.

## 1. Fixtures and setup

- Build fixtures inside the `it` or in `beforeEach`, never at `describe` level or module level. Stryker measures coverage per test, so code that runs outside a test is not linked to any test, and its mutants are reported as surviving or uncovered.
- Prefer small per-case helpers (`makeUser(...)`, `makeSite(...)`) to one large shared fixture. A shared fixture hides gaps because every test passes for the same reason.
- Give each test its own temp folder and output folder.
- To test a changed-flag or "only this differs" branch, use a fixture where that one thing is the only difference.

## 2. Assert exact values

- Use `toBe` and `toEqual` with the full expected value: error `name` and `message`, response body, status, headers, log arguments, rendered text.
- `toContain`, `toMatch(/x/)` and `toBeTruthy()` let many mutants pass. Use them only when the exact value really does not matter.
- `not.toThrow(/x/)` can pass for the wrong reason (another error was thrown). Assert what *does* happen.
- For character-scanning loops, assert the whole output string.
- To check how something was written (an attribute instead of a property), spy on the method, for example `setAttribute`.

## 3. Make the behaviour observable

Many surviving mutants are in code whose effect the test cannot see.

- **Guards with the same result on both paths.** Use a fake that returns a real value, then assert it was *not* called.
- **Path traversal guards.** Create real files where the traversal would land, so a broken guard would serve them.
- **"Must be skipped" logic.** Give the skipped thing content that would show up in the output if it were read.
- **Stale answers** (a slow request answering after a newer one). Start request A, start B, then let A answer. Check that A's answer is dropped.
- **Timing.** Fake the clock (`vi.useFakeTimers`, or two `mockReturnValueOnce` calls on `performance.now`), and use numbers whose rounding shows in the result.

## 4. Inputs: near misses and whole tables

- Regexes and matchers: add near-miss negatives (one character off, the wrong extension, a missing anchor). More positive cases do not kill regex mutants.
- Lookup tables and alias maps: use `it.each` over the whole table, not one sample row.
- Limits: test every value from 0 to the limit, and one past it.
- Outside keys: include `__proto__`, `constructor` and `toString` as inputs wherever a key comes from content, config or a request. See [implementation.md](implementation.md), "Treat every key from content, config or a request as hostile".

## 5. Dependencies, stubs and fakes

- When tests inject a dependency (`fetch`, a clock, storage), add at least one test that uses the real default.
- Stub browser APIs that happy-dom lacks on the prototype, and restore the original property descriptor afterwards.
- Mock `console` when a test checks logging, and restore it in `afterEach`.
- Framework hooks (Vite plugins, Astro integrations, middleware) are plain functions. Call them directly with `vi.fn()` helpers instead of starting the framework.
- If a file lists entry points by path, check that each path exists on disk.
- Vitest quirk: a `vi.fn` that rejects or throws can fail the test even when the code catches the error. Workaround: in the `vi.mock` factory, use a plain function that reads a mutable state object.

## 6. Every source file gets its own test file

A file can score well only through other files' tests and still have no direct test. When you add `foo.ts`, add `foo.test.ts` next to it. Glue with top-level side effects (an entry that mounts the app, a server start file) is covered by the end-to-end suite and left out of the coverage floors. Its exclusion goes in `vitest.config.ts`; Stryker's `mutate` list in `tooling/stryker/stryker.config.json` does not follow it, so add it there too if the file should not be mutated. `src/content.config.ts` is excluded from coverage and from the Stryker `mutate` list.

## 7. UI, end-to-end and browser tests

- Test logic in plain modules first (implementation.md, "Write code whose behaviour can be observed"). Component tests come second, and one test file per component is still the rule.
- DOM tests run under happy-dom, set per file with `// @vitest-environment happy-dom` on the first line.
- End-to-end and browser suites (Playwright, or Vitest browser mode) cover what only a real browser shows: hydration of islands, routing, focus and keyboard paths, layout breakpoints. Keep them few and stable: each one is slow, and a flaky one is worse than none.
- A flaky test is a bug. Re-run once; a second failure is real. Never add a retry or a longer timeout without finding the cause.
- **The browser suite (Playwright, Chromium only).** The specs are in `test/e2e/`, the config in `tooling/playwright.config.ts`. They run against the built site: `npm run build`, then `npm run test:e2e` (the config starts `astro preview` on port 4399). `npm run check -- --e2e` runs the fast gates, then both. Install the browser once per machine with `npx playwright install chromium`; without it the check step is skipped locally and fails on CI. Add a spec only for what only a real browser shows, a few tests per file, one file per page or behaviour.
- Rules for these specs: locators by role and label, not by classes (an id is fine where an element has no role); expected texts, prices, the phone number and the product to use are read from the content and settings files through `test/e2e/support/content.ts`, never written as literals, so a CMS edit does not break a spec; no screenshot comparisons; no retries. The `test` from `test/e2e/support/fixtures.ts` aborts every request that leaves the preview server and records it, so a spec can never reach WhatsApp, an analytics service or a font host. A spec that presses an order button must assert the recorded `wa.me` address and never let it load. The fixture also fails a test that makes a request on a scheme that could open an app (`whatsapp:`, `intent:`, `tel:`).
- **The phone project.** A second Playwright project, `mobile`, emulates a Pixel 7 (touch, mobile viewport rules, 390 × 664) and runs only the specs tagged `@mobile`; the desktop project skips them. Tag a describe block, `test.describe('… @mobile', …)`, and the whole block moves. Run only the phone specs with `npx playwright test -c tooling/playwright.config.ts --project=mobile`. A fake DOM cannot show what a phone's browser does (layout at 390 px, the back/forward cache, a sticky header), so this is where those checks live; keep it small, since every phone spec adds to the CI time. The specs are `phone-back`, `phone-cards`, `phone-buy-bar`, `phone-header` and `phone-first-screen`.
  - **Measure the settled layout.** A section's reveal moves it a few pixels for a moment, and `page.goto()` does not wait for that, so a rectangle read at once can be off by the slide. The specs that measure a layout set `test.use({ reducedMotion: 'reduce' })` (reveals show at once) and read rectangles with `settledBox` from `test/e2e/support/layout.ts`, which waits until the rectangle is the same for a few frames. The Back specs do not emulate: they test real behaviour and measure nothing.
  - **A real back/forward cache.** Playwright starts Chromium with the cache off, and its default headless shell never uses it. The mobile project drops the switch (`ignoreDefaultArgs`) and runs the full browser (`channel: 'chromium'`, installed by `playwright install chromium`). A spec that depends on a restored page first asserts that `pageshow` reported `persisted === true`, so it cannot pass on a page that loaded again. Go back with `history.back()` from the page, not `page.goBack()`, which waits for a new load. `test/e2e/support/back-cache.ts` adds three things the Back specs need: they wait until no request is in flight before leaving the page (the menu prefetches its links and the photos load lazily, and an outstanding request keeps a page out of the cache); a page that was not restored fails with the browser's own reason (CDP `Page.backForwardCacheNotUsed`) instead of a bare timeout; and a spec runs once more only when that reason is the machine's (the browser evicting cached pages under memory pressure, seen with 16 workers at once), never for a reason that belongs to the page.
  - **A second build for the compact buy bar.** The shipped product page setting is `mobileBar: "labeled"`, and a built page cannot switch style. `tooling/e2e-compact-bar-site.ts` copies the sources into `reports/e2e/` (git-ignored), changes that one line in the copy, builds it and serves it on port 4398 (`test/e2e/support/sites.ts`); the Playwright config starts it beside the normal preview. A spec aims `baseURL` at it with `test.use({ baseURL: COMPACT_ORIGIN })`. It adds one extra site build to every run (about 15 s warm, up to a minute cold). The repository's own files are not touched.
- Astro: render real `.astro` components through the container API (`experimental_AstroContainer`) instead of mocking the renderer. It can change in any Astro release, so keep its use in one helper.

## 8. Mutation testing (Stryker)

Stryker runs in CI, not in your task. See [ci-pipeline.md](ci-pipeline.md). The level is set in `tooling/project.config.ts` (`mutation.level`: off, diff or full). With `off`, CI does not run it by itself, but a run on request still works: `gh workflow run mutation-branch.yml -f ref=<branch>`, or `node scripts/stryker-changed.ts --run --even-if-off` locally on a committed branch.

- **Your part:** write the tests as sections 1 to 7 say, make sure the file's tests pass (`npx vitest run <file>`), and push the branch **once the change is reviewable, not after every commit**. The `mutation-diff` job scores the source files you changed. It fails when the changed set is under 75, or a changed file is under 80 (a file's floor can be lowered only by `tooling/mutation-waivers.json`, with a reason and the change that classified the survivors).
- **Done when:** the survivors of your changed files are killed or classified (equivalent mutant, or noise), and the job is green. The survivors, with the original and the changed code, are in the job log.
- **Never run `npx stryker run` yourself.** A raw run puts its sandbox inside the repo, where a git call from a test or a mutant can reach the main checkout and change its branch, refs or config. It has happened.
- **A local run is the exception:** a tight loop on one file that should take under 10 minutes, or while CI is down. Never a full run. Commit first (the script refuses a dirty tree), then from the repo root: `node scripts/stryker-changed.ts --run` (every changed file) or `node scripts/stryker-changed.ts` (the plan only). It runs a copy of `HEAD` in a temp folder with no git repository above it, and copies nothing back if the main checkout changed. If it refuses or reports a change, stop and report its message.
- Mutants in module-level constants ("static" mutants) often survive under the Vitest runner, because modules are not reloaded for each mutant. Check them by hand and treat them as noise.
- Floors: coverage 80 lines, 90 functions, 80 branches, 80 statements (root `vitest.config.ts`). Mutation 75 for the changed set and 80 per changed file, 75 for the whole repo; above 90 is healthy.

## 9. Agent and shell notes

- Do not run the full Vitest suite or `npm run check` in agent sessions. Run only the test files for the code you changed.
- **The local ladder.** Climb only as far as the change needs.
  - Unit tests: the test files of the changed code, or `npx vitest related <changed files> --run`. Never the whole unit suite.
  - End-to-end and browser tests: only the specs the brief names and the specs of the feature you changed. Never the whole suite locally; CI runs it on every push. The exception is reproducing a failure that only CI shows, and then only the failing spec.
  - Flakes: at most 10 serial local runs of one spec, then report what you saw. For a larger count, run the spec in parallel on CI.
  - Slow measurements (timing, memory) only for a task on the code they guard. Any other task writes "not run: off the hot path".
  - A brief names the targeted specs and whether mutation applies; if it does not, ask the Lead.
- **Never wait with a fixed `sleep N`.** It overshoots, and the dead time adds up (one project measured 47 to 75 minutes of a 2 to 3 hour task). Start a long command in the background and wait for its exit notice; if you must poll, wait for an end marker with an overall timeout: `until grep -q '<end marker>' out.txt; do sleep 15; done`. Start the next independent job while it runs.
- `node -e` and heredocs mangle `\n` and backslashes. Use the Edit or Write tools to change test files, and use absolute paths.

## 10. Manual phone checks

What the phone project cannot reproduce: a real on-screen keyboard, Safari's own back/forward cache, a screen with a notch or a gesture bar, and how motion feels. The owner runs this list on a real phone (an Android with Chrome, and an iPhone with Safari when one is at hand) against the staging site, before each release pull request. Never press the final send in WhatsApp: open the chat, read the prefilled text, go back.

**Keyboard and the search bar**

- [ ] Tienda, at the top of the page: tap the search field. The header stays whole (the logo is not cut off), the bar sits just under it, and at least two result rows show above the keyboard after typing "proteina". Repeat from five scroll positions.
- [ ] The header's search button: the panel opens, the keyboard does not hide the field, and the results can be tapped.
- [ ] Contacto: tap each field of the form. The field stays visible above the keyboard, and the page does not jump sideways.

**Back and the cache**

- [ ] Tienda → menu → Contacto → Back: Tienda comes back with the menu closed, and a tap on the page works. Android and iPhone.
- [ ] Tienda → search a word → tap a result → Back: the results are closed, on the Tienda bar and on the header's panel.
- [ ] Add a product, send the order (stop in WhatsApp), return to the browser: the cart still shows "Pedido enviado".

**Screen edges**

- [ ] A product page with the compact bar, and again with the labeled bar (flip `mobileBar` in the CMS and rebuild the preview): the bar sits above the home indicator, every button is easy to tap, and the last related product is not under the bar at the end of the page.
- [ ] The cart drawer and the menu: nothing is cut off at the bottom or by a notch, in portrait and in landscape.

**Motion**

- [ ] Scroll Inicio, Tienda and a product page at a normal pace on a mid-range phone: the sections appear as they come into view, with no blank gap and no stutter.
- [ ] With the phone's reduced-motion setting on: content shows at once, with no sliding.
- [ ] The cart drawer, the menu and the product photo zoom open and close smoothly.

**Things headless Chromium cannot show**

- [ ] Contacto: the map shows a pin at the store's address, and "Cómo llegar" opens the route in the Maps app or the browser.
- [ ] Every WhatsApp button (cart, product page, Contacto, ofertas) opens the chat with the right number and the prefilled text.

## Checklist for a new test file

- [ ] Fixtures are built per test, not at `describe` level.
- [ ] Assertions use exact values.
- [ ] Each guard has a test where breaking it would change the outcome.
- [ ] Regexes have near-miss negatives, and tables are covered with `it.each`.
- [ ] Prototype keys are tried wherever outside keys are accepted.
- [ ] At least one test uses the real default of each injected dependency.
- [ ] The targeted tests passed locally before the push, and the branch took 2 or 3 pushes.
- [ ] `mutation-diff` finished on the last push and is green (or the `no-mutation` label is set for an allowed reason), and the survivors were read.
