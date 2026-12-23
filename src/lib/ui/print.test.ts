import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The print rules of the stylesheet. The files are read as text: Tailwind compiles it at build time, so a unit
 * test cannot load the compiled rules.
 */
const CSS = ['theme', 'base', 'buy-bar', 'motion']
  .map((name) =>
    readFileSync(
      fileURLToPath(new URL(`../../styles/${name}.css`, import.meta.url)),
      'utf8',
    ),
  )
  .join('\n');

/** The whole first `@media print` block, its nested rules included. */
function printBlock(css: string): string {
  const start = css.indexOf('@media print ');
  if (start < 0) throw new Error('no @media print block');
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, i + 1);
    }
  }
  throw new Error('the @media print block is not closed');
}

describe('print stylesheet', () => {
  it('hides the cart and nav drawers and their backdrops when printing', () => {
    expect(printBlock(CSS)).toMatch(
      /#cart-backdrop,\s*#cart-drawer,\s*#nav-backdrop,\s*#nav-drawer \{\s*display: none;\s*\}/,
    );
  });

  it('hides the drawers only in print, so no screen rule hides them', () => {
    const screen = CSS.replace(printBlock(CSS), '');
    expect(screen).not.toMatch(
      /#(cart|nav)-(drawer|backdrop)\b[^{}]*\{[^}]*display:\s*none/,
    );
  });
});
