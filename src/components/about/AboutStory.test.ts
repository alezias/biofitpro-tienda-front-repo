import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import AboutStory from './AboutStory.astro';

const COPY = {
  eyebrow: 'Nosotros',
  headline: 'La tienda',
  paragraphs: ['Un párrafo.'],
  buttons: [{ label: 'Ver productos', href: '/tienda/' }],
};

/** The opening tag of the section, for the story at the top of the page or below another section. */
async function sectionTag(first: boolean, anchor?: string): Promise<string> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(AboutStory, {
    props: { copy: { ...COPY, anchor }, first },
  });
  return html.match(/<section\b[^>]*>/)?.[0] ?? '';
}

describe('AboutStory', () => {
  it('keeps space above and below its own at the top of the page', async () => {
    expect(await sectionTag(true)).toBe(
      '<section class="page-container grid items-center gap-10 pb-4 pt-6 sm:pb-8 md:pt-12">',
    );
  });

  it('sets no space for its neighbours further down, so the column sets the gap', async () => {
    expect(await sectionTag(false)).toBe(
      '<section class="page-container grid items-center gap-10">',
    );
  });

  it('takes its anchor as its id, and lands clear of the header', async () => {
    expect(await sectionTag(false, 'historia')).toBe(
      '<section id="historia" class="page-container grid items-center gap-10 scroll-mt-24">',
    );
  });
});
