import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The drawer's script is inline in the .astro file, which a unit test cannot run, so these checks read
 * the source. The focus behaviour itself is tested in src/lib/ui/drawer.test.ts.
 */
const SOURCE = readFileSync(
  fileURLToPath(new URL('./NavDrawer.astro', import.meta.url)),
  'utf8',
);

describe('NavDrawer', () => {
  it('has a close button with the id its script looks up', () => {
    expect(SOURCE).toContain('<button id="nav-close" type="button"');
  });

  it('starts focus on the close button when it opens, not on the logo link', () => {
    expect(SOURCE).toMatch(
      /openClass: 'nav-open',\s*(?:\/\/[^\n]*\n\s*)?initialFocus: document\.getElementById\('nav-close'\),/,
    );
  });
});
