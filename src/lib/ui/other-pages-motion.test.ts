import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Which blocks of the other pages move: the product page only below its buy box, Nosotros, Contacto and 404 at
 * the rich intensity, the cards of Nosotros and Contacto as cascades, and the chips and forms never. The pages
 * are Astro files, so these checks read their sources.
 */
const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

function read(path: string): string {
  return readFileSync(`${SRC_DIR}${path}`, 'utf8');
}

/** The opening tag of the first element whose opening tag contains `pattern`. */
function openingTag(source: string, pattern: RegExp): string {
  const tag = [...source.matchAll(/<[a-zA-Z][^>]*>/g)]
    .map((m) => m[0])
    .find((t) => pattern.test(t));
  if (!tag) throw new Error(`no element matches ${pattern}`);
  return tag;
}

const TOUCHED = [
  'pages/producto/[handle].astro',
  'pages/nosotros.astro',
  'pages/contacto.astro',
  'pages/404.astro',
  'components/about/AboutStory.astro',
  'components/about/AboutValues.astro',
  'components/about/AboutBrands.astro',
  'components/about/AboutClosing.astro',
  'components/contact/ContactCards.astro',
  'components/contact/ContactForm.astro',
  'components/contact/ContactMap.astro',
  'components/product/ProductRelated.astro',
  'components/shop/ProductListing.astro',
];

describe('the other pages: no legacy reveal is left', () => {
  it.each(TOUCHED)('%s marks nothing with data-reveal', (file) => {
    expect(read(file)).not.toContain('data-reveal');
  });
});

describe('the intensity of each page', () => {
  it.each(['pages/nosotros.astro', 'pages/contacto.astro', 'pages/404.astro'])(
    '%s runs the rich intensity',
    (file) => {
      expect(read(file)).toMatch(/<Layout motion="rich"/);
    },
  );

  it('the product page takes the calm default', () => {
    expect(read('pages/producto/[handle].astro')).not.toMatch(
      /<Layout[^>]*motion=/s,
    );
  });
});

describe('the product page: nothing above the buy box moves', () => {
  it('the section with the gallery and the buy box is not marked', () => {
    const source = read('pages/producto/[handle].astro');
    const section = openingTag(
      source,
      /class="page-container grid grid-cols-1 items-start/,
    );
    expect(section).not.toContain('data-motion');
  });

  it('the related products: the heading rises and the cards cascade', () => {
    const source = read('components/product/ProductRelated.astro');
    expect(source).toMatch(/<SectionHeading\s+reveal\b/);
    expect(source).toContain(
      '<div data-motion-move="cascade" class="mt-6 grid',
    );
  });
});

describe('Nosotros', () => {
  it('leaves the story, which is the first screen, unmarked', () => {
    expect(read('components/about/AboutStory.astro')).not.toContain(
      'data-motion',
    );
  });

  it('reveals the values heading and cascades the values', () => {
    const source = read('components/about/AboutValues.astro');
    expect(source).toMatch(/<SectionHeading\s+reveal\b/);
    expect(source).toContain('<ul data-motion-move="cascade"');
  });

  it('cascades the brands band as a card, so its chips are not moved on their own', () => {
    const source = read('components/about/AboutBrands.astro');
    expect(source).toContain(
      '<section data-motion-move="cascade" class="page-container pb-6',
    );
    expect(source).not.toMatch(/<SectionHeading\s+reveal\b/);
  });

  it('cascades the closing band as a card', () => {
    const source = read('components/about/AboutClosing.astro');
    expect(source).toContain(
      '<section data-motion-move="cascade" class="page-container">',
    );
  });
});

describe('Contacto', () => {
  /** The block of the page title: its section and everything in it. */
  const TITLE_BLOCK =
    /<section class="page-container pt-8 sm:pt-14">[\s\S]*?<\/section>/;

  it('keeps the page title still, with no move on it or on its heading', () => {
    const block = read('pages/contacto.astro').match(TITLE_BLOCK)?.[0];
    expect(block).toBeDefined();
    expect(block).not.toContain('data-motion');
    expect(block).not.toMatch(/\breveal\b/);
  });

  it('cascades the contact cards', () => {
    expect(read('components/contact/ContactCards.astro')).toContain(
      '<ul data-motion-move="cascade"',
    );
  });

  it('never animates the form: the page does not wrap it and the component marks nothing', () => {
    const page = read('pages/contacto.astro');
    expect(page).toContain('<ContactForm copy={T.form} />');
    expect(page).not.toMatch(/data-motion[^>]*>\s*<ContactForm/);
    expect(read('components/contact/ContactForm.astro')).not.toContain(
      'data-motion',
    );
  });

  it('cascades the map block as a card, on its section, which is the hash target and does not move', () => {
    expect(read('components/contact/ContactMap.astro')).toContain(
      '<section id={CONTACT_MAP_ANCHOR} data-motion-move="cascade"',
    );
  });
});

describe('the 404 page', () => {
  it('keeps its whole block still: it is the first screen', () => {
    const source = read('pages/404.astro');
    expect(source).not.toContain('data-motion');
    expect(source).not.toMatch(/\breveal\b/);
    expect(
      openingTag(source, /class="mx-auto max-w-2xl text-center"/),
    ).not.toContain('data-motion');
  });
});

describe('never animated', () => {
  it.each([
    'components/shop/CategoryChips.astro',
    'components/site/SearchBox.astro',
    'components/ui/Input.astro',
    'components/ui/QuantityStepper.astro',
    'components/contact/ContactForm.astro',
  ])('%s carries no move', (file) => {
    expect(read(file)).not.toContain('data-motion');
  });
});
