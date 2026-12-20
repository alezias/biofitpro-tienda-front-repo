import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import CartDrawer from './CartDrawer.astro';

// The settings are read from their YAML files, as the build reads them, so the test needs no content store.
vi.mock('astro:content', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  // js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
  // @ts-expect-error -- untyped module
  const { load } = await import('js-yaml');
  return {
    getEntry: async (_collection: string, id: string) => ({
      id,
      data: load(
        readFileSync(
          fileURLToPath(
            new URL(`../../content/settings/${id}.yaml`, import.meta.url),
          ),
          'utf8',
        ),
      ),
    }),
    getCollection: async () => [],
  };
});

/** The drawer markup, as HTML. */
async function renderDrawer(): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(CartDrawer);
}

/** The class attribute of the first tag that matches `tag`, whose text is the part before `class`. */
function classOf(html: string, tag: RegExp): string | undefined {
  return tag.exec(html)?.[1];
}

describe('CartDrawer markup', () => {
  it('sets the cart title in the heading-3 type token', async () => {
    const html = await renderDrawer();
    expect(classOf(html, /<h2 class="([^"]*)">/)).toBe(
      'font-display text-h3 font-medium italic text-ink',
    );
  });

  it('shows the sent order reference on the plinth surface', async () => {
    const html = await renderDrawer();
    expect(classOf(html, /<p id="cart-sent-ref" class="([^"]*)">/)).toBe(
      'mt-2 inline-block rounded-md bg-plinth px-2 py-0.5 font-mono text-[13px] font-bold text-ink',
    );
  });

  it('shows the sent order summary on the plinth surface', async () => {
    const html = await renderDrawer();
    expect(
      classOf(html, /<div class="([^"]*)">\s*<ul id="cart-sent-lines">/),
    ).toBe(
      'mt-2 rounded-md bg-plinth px-3 py-2 text-left text-[14px] text-ink',
    );
  });

  it('starts the sent panel hidden', async () => {
    const html = await renderDrawer();
    expect(html).toMatch(/<div id="cart-sent" class="[^"]*" hidden/);
  });
});
