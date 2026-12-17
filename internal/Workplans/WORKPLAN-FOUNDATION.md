# Foundation workplan: DevTemplate stages 0 to 4

Written 2026-12-16 by Foundation. Source: `docs/BUILD-BRIEF.md` section 4 and DevTemplate `PLAYBOOK.md`. **Status:** stage 0 and 1 done locally, GitHub setup waiting for the user's go-ahead.

## Stage 0 and 1 (wave 0), 2026-12-16

Decisions used: preset `astro`, npm, mutation `off`, internal record `tracked` (assumed, brief open item 5), not open source, name `biofitpro-store`, repo `alezias/biofitpro-tienda-front-repo`.

Done:
- Template files from `astro-njx-store-template` `origin/main` (546b014, PR #1 merge) copied without git history, without `submit-assets/` and `screenshot.png`. The template's local `main` was 15 commits behind `origin/main`: the files come from `origin/main`.
- Scaffold run, `package.json` merged and renamed, `tsconfig.json` added (`astro/tsconfigs/strict`, exclude `dist scripts tooling internal`), `npm install`, lockfile updated within ranges (audit clean).
- Lint and format clean. `biome.json`: Tailwind directives on, `docs/handoff` excluded (verbatim copies of read-only inputs).
- Coverage: the template had no Vitest tests under `src/`. Added one test file next to every `.ts` file in `src/` (25 files; the two `scripts/test-*.mjs` unit tests ported, `test-sku.mjs` and `test-whatsapp.mjs` removed with their npm scripts). Coverage 100 % lines, 97 % branches, no exclusions. `scripts/test-shopify-fixture.mjs` stays: `npm run test:shopify` passes.
- `esbuild` and `js-yaml@4` added as dev dependencies: `scripts/sku-next.mjs` needs them (they were not installed).
- Handoff material copied to `docs/handoff/` (brief section 4, step 6). Template README kept as `docs/template-README.md`.

Left for later stages:
- Stage 2: layer rules in dependency-cruiser (ask the Architect), Knip entries as modules land. Mutation stays `off` (user's choice).
- Stage 3: e2e / Lighthouse gate if wanted. Stage 4: weekly runs, Astro canary, release checklist.
- `src/styles/global.css` has 3 Biome warnings (`!important`, specificity); the design-shell task replaces the file.

## GitHub setup, 2026-12-16

- Merge commits only, branches deleted after merge, `no-mutation` label, Dependabot alerts: done with `gh`.
- Ruleset and branch protection: not available (private repo on a free plan). The user chose to rely on the local hooks and on the Lead opening every PR. No server-side enforcement of `fast gates`: reviewers must check that CI is green before merging.
- A test PR (`task/0.1a-ci-check`) proved CI runs. `fast gates` and `e2e and browser` pass. CodeQL and the osv-scanner SARIF upload failed (code scanning needs GitHub Advanced Security on a private repo), so `.github/workflows/security.yml` is now project-owned (owner `seed` in `.devtemplate.json`) with only the weekly audit. Restore the DevTemplate version if the repo goes public.

## DevTemplate sync, 2026-12-16

Synced to DevTemplate 2ddc175 (the findings of this project's stage 0). `.devtemplate.json` options: `github: private-free`. Took the template's versions of `security.yml`, `osv-scanner.toml`, `ci-pipeline.md` and `quality-tooling.md`; kept our `biome.json` (it also excludes `docs/handoff`). Sync reports 40 seed, 40 current.

Synced again to DevTemplate 8bb9e38: `stryker-changed.ts --even-if-off`. With mutation `off`, CI runs no Stryker by itself, but a run on request works: `gh workflow run mutation-branch.yml -f ref=<branch>`, or `node scripts/stryker-changed.ts --run --even-if-off` locally on a committed branch.
