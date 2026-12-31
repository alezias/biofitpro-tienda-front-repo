import { describe, expect, it } from 'vitest';
import type { Collection, Product } from '../commerce/types';
import { type PageSection, shownSections } from './sections';

function makeProduct(
  overrides: Partial<Product> & Pick<Product, 'handle'>,
): Product {
  return {
    id: overrides.handle,
    title: overrides.handle,
    sku: 'BFP-PRO-001',
    description: '',
    images: [],
    price: { amount: 10, currency: 'USD' },
    variants: [],
    tags: [],
    collectionHandles: [],
    ...overrides,
  };
}

const link = { label: 'Ver', href: '/tienda/' };
const head = { eyebrow: 'Antetítulo', title: 'Título', hidden: false };

const hero = {
  ...head,
  type: 'hero',
  variant: 'lifestyle',
  headline: 'Título',
  lead: 'Texto.',
  primaryButton: link,
  whatsappButtonLabel: 'Pedir',
  chips: ['a', 'b'],
  featuredProduct: 'whey',
} satisfies PageSection;
const categories = {
  ...head,
  type: 'categories',
  link,
  handles: ['proteinas'],
} satisfies PageSection;
const featured = {
  ...head,
  type: 'featured',
  link,
  products: ['combo', 'whey'],
} satisfies PageSection;
const combos = {
  ...head,
  type: 'combos',
  lead: 'Texto.',
  link,
} satisfies PageSection;
const faq = {
  ...head,
  type: 'faq',
  anchor: 'preguntas',
  lead: 'Texto.',
  askLabel: 'Preguntar',
  askMessage: 'Hola.',
  items: [],
} satisfies PageSection;
const howToOrder = {
  ...head,
  type: 'howToOrder',
  steps: [],
  button: { label: 'Empezar' },
} satisfies PageSection;

const whey = makeProduct({
  handle: 'whey',
  collectionHandles: ['proteinas'],
});
const combo = makeProduct({ handle: 'combo', isCombo: true });
const proteinas: Collection = {
  id: 'p',
  handle: 'proteinas',
  title: 'Proteínas',
  description: '',
};
const catalog = {
  products: [whey, combo],
  getProduct: async (handle: string) =>
    [whey, combo].find((p) => p.handle === handle) ?? null,
  getCollection: async (handle: string) =>
    handle === proteinas.handle ? proteinas : null,
};
const STORE = {
  city: 'Quito, Ecuador',
  instagram: {
    handle: '@biofitproec',
    url: 'https://www.instagram.com/biofitproec/',
  },
  tiktok: {
    handle: '@biofitpro.ec',
    url: 'https://www.tiktok.com/@biofitpro.ec',
  },
};
const social = {
  ...head,
  type: 'social',
  lead: 'Texto.',
} as unknown as PageSection;

describe('shownSections', () => {
  it('keeps the list order, whatever it is', async () => {
    const shown = await shownSections(
      [faq, howToOrder, hero, featured],
      catalog,
      STORE,
    );

    expect(shown.map((section) => section.type)).toEqual([
      'faq',
      'howToOrder',
      'hero',
      'featured',
    ]);
  });

  it.each(['howToOrder', 'goals', 'faq', 'offers'] as const)(
    'passes a %s section only its copy',
    async (type) => {
      // Only `type` matters here; the rest of the copy is passed through untouched.
      const section = { ...faq, type } as unknown as PageSection;

      expect(await shownSections([section], catalog, STORE)).toEqual([
        { type, copy: section },
      ]);
    },
  );

  it('gives the social section the accounts the store has', async () => {
    expect(
      await shownSections([social], catalog, {
        ...STORE,
        tiktok: undefined,
      }),
    ).toEqual([
      {
        type: 'social',
        copy: social,
        instagram: STORE.instagram,
        tiktok: undefined,
      },
    ]);
  });

  it('leaves out the social section when the store has no account, and its heading with it', async () => {
    const shown = await shownSections([social, faq], catalog, {
      city: STORE.city,
    });

    expect(shown.map((section) => section.type)).toEqual(['faq']);
  });

  it('leaves out the hidden sections', async () => {
    const shown = await shownSections(
      [hero, { ...faq, hidden: true }, howToOrder],
      catalog,
      STORE,
    );

    expect(shown.map((section) => section.type)).toEqual([
      'hero',
      'howToOrder',
    ]);
  });

  it('gives the hero the product of its card and no packshots', async () => {
    expect(await shownSections([hero], catalog, STORE)).toEqual([
      { type: 'hero', copy: hero, product: whey, packshots: [] },
    ]);
  });

  it('gives the hero its packshots, in the order the section lists them', async () => {
    const [shown] = await shownSections(
      [{ ...hero, packshots: ['combo', 'whey'] }],
      catalog,
      STORE,
    );

    expect(shown?.type === 'hero' && shown.packshots).toEqual([combo, whey]);
  });

  it('gives the categories their tiles, with counts', async () => {
    const [shown] = await shownSections([categories], catalog, STORE);

    expect(shown?.type === 'categories' && shown.tiles).toEqual([
      expect.objectContaining({ handle: 'proteinas', count: 1 }),
    ]);
  });

  it('gives the featured section the products it lists, in the order of the list', async () => {
    expect(await shownSections([featured], catalog, STORE)).toEqual([
      { type: 'featured', copy: featured, products: [combo, whey] },
    ]);
  });

  it('stops with the handle when the featured list names a product that is not in the catalog', async () => {
    await expect(
      shownSections(
        [{ ...featured, products: ['whey', 'nope'] }],
        catalog,
        STORE,
      ),
    ).rejects.toThrow('no product with the handle "nope"');
  });

  it('gives the combos section the combos', async () => {
    expect(await shownSections([combos], catalog, STORE)).toEqual([
      { type: 'combos', copy: combos, products: [combo] },
    ]);
  });

  it('leaves out the combos section when the catalog has no combo', async () => {
    const shown = await shownSections(
      [combos, faq],
      { ...catalog, products: [whey] },
      STORE,
    );

    expect(shown.map((section) => section.type)).toEqual(['faq']);
  });

  it('stops with the handle when a section names a product that is not in the catalog', async () => {
    await expect(
      shownSections([{ ...hero, featuredProduct: 'nope' }], catalog, STORE),
    ).rejects.toThrow('no product with the handle "nope"');
  });
});

describe('a section whose picks are all hidden', () => {
  it('leaves out the featured section, and its heading with it', async () => {
    const hidden = makeProduct({ handle: 'whey', draft: true });
    const shown = await shownSections(
      [{ ...featured, products: ['whey'] }, faq],
      { ...catalog, getProduct: async () => hidden },
      STORE,
    );

    expect(shown.map((section) => section.type)).toEqual(['faq']);
  });

  it('leaves out the categories section when its only category is hidden, and its heading with it', async () => {
    const hidden: Collection = { ...proteinas, draft: true };
    const shown = await shownSections(
      [categories, faq],
      { ...catalog, getCollection: async () => hidden },
      STORE,
    );

    expect(shown.map((section) => section.type)).toEqual(['faq']);
  });
});

describe('the brands section', () => {
  const brands = {
    ...head,
    type: 'brands',
    moreLabel: 'Ver todas',
  } satisfies PageSection;

  it('takes each brand of the catalog once', async () => {
    const products = [
      makeProduct({ handle: 'a', brand: 'Herbalmax' }),
      makeProduct({ handle: 'b', brand: 'Herbalmax' }),
    ];
    const [shown] = await shownSections(
      [brands],
      { ...catalog, products },
      STORE,
    );

    expect(shown).toEqual({
      type: 'brands',
      copy: brands,
      brands: ['Herbalmax'],
    });
  });

  it('is left out when no product has a brand', async () => {
    expect(await shownSections([brands], catalog, STORE)).toEqual([]);
  });
});

describe('the contact page: heading, contact and map', () => {
  const CONTACT_STORE = {
    ...STORE,
    address: 'Calle 1',
    city: 'Quito',
    mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1',
  };
  const heading = {
    type: 'heading',
    eyebrow: 'Contacto',
    headline: 'Hablemos',
    lead: 'Texto.',
  } as unknown as PageSection;
  const contact = {
    type: 'contact',
    hidden: false,
    cards: {},
    form: {},
  } as unknown as PageSection;
  const map = {
    type: 'map',
    hidden: false,
    title: 'Mapa',
    fallback: 'Mapa · {city}',
    directions: 'Cómo llegar',
  } as unknown as Extract<PageSection, { type: 'map' }>;
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Calle 1, Quito')}`;

  it('gives the map its embed and its directions, and the address card the map of the page', async () => {
    const shown = await shownSections(
      [heading, contact, map],
      catalog,
      CONTACT_STORE,
    );
    expect(shown.map((section) => section.type)).toEqual([
      'heading',
      'contact',
      'map',
    ]);
    expect(shown[1]).toMatchObject({ addressLink: '/contacto/#mapa' });
    expect(shown[2]).toMatchObject({
      src: 'https://www.google.com/maps/embed?pb=1',
      href: directions,
      field: 'mapEmbedUrl',
    });
  });

  it('names the location as the setting of the map when the store has its coordinates', async () => {
    const shown = await shownSections([map], catalog, {
      ...CONTACT_STORE,
      location: { lat: -0.1, lng: -78.5 },
    });
    expect(shown[0]).toMatchObject({ field: 'location' });
  });

  it('leaves the map out when the page hides it, and sends the address to the directions', async () => {
    const shown = await shownSections(
      [heading, contact, { ...map, hidden: true }],
      catalog,
      CONTACT_STORE,
    );
    expect(shown.map((section) => section.type)).toEqual([
      'heading',
      'contact',
    ]);
    expect(shown[1]).toMatchObject({ addressLink: directions });
  });

  it('leaves the map out when the store has no map, and the address goes to the directions', async () => {
    const shown = await shownSections([heading, contact, map], catalog, {
      ...CONTACT_STORE,
      mapEmbedUrl: undefined,
    });
    expect(shown.map((section) => section.type)).toEqual([
      'heading',
      'contact',
    ]);
    expect(shown[1]).toMatchObject({ addressLink: directions });
  });
});
