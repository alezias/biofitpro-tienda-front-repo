import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../lib/commerce';
import ProductListing from './ProductListing.astro';

const CARD = {
  kind: 'product-card',
  addLabel: 'Agregar',
  chooseFlavorLabel: 'Elegir sabor',
  chooseOptionLabel: 'Elegir opción',
  chooseShortLabel: 'Elegir',
  ariaAdd: 'Agregar {title} al carrito',
  ariaChoose: 'Elegir opciones de {title}',
  ariaSoldOut: '{title}: agotado',
  fromLabel: 'Desde',
  brandFallback: '{store}',
  badges: {
    combo: 'Combo',
    oferta: 'Oferta',
    envio: 'Envío gratis',
    agotado: 'Agotado',
  },
  counts: {
    flavor: { one: '{n} sabor', many: '{n} sabores' },
    option: { one: '{n} opción', many: '{n} opciones' },
    product: { one: '{n} producto', many: '{n} productos' },
    more: '+{n}',
  },
};

vi.mock('../../lib/settings', async () => {
  const { fillStore } = await import('../../lib/settings/values');
  return {
    fillStore,
    getSettings: async () => CARD,
    getStore: async () => ({ freeShippingThreshold: 1000 }),
    getStoreValues: async () => ({
      store: 'BioFitPro',
      city: 'Quito, Ecuador',
      threshold: '$30',
      surcharge: '6',
    }),
  };
});

const money = (amount: number) => ({ amount, currency: 'USD' });

function makeProduct(): Product {
  return {
    id: 'p',
    handle: 'creatina',
    title: 'Creatina',
    sku: 'BFP-TST-000',
    description: '',
    images: [],
    price: money(15),
    variants: [
      {
        id: 'v1',
        sku: 'BFP-TST-1',
        title: 'Variante 1',
        price: money(15),
        available: true,
      },
    ],
    tags: [],
    collectionHandles: [],
  };
}

/** The page's copy of the collection: only the parts the listing reads. */
const COPY = {
  sortLabel: 'Ordenar',
  sortOptions: {
    popular: 'Más pedidos',
    priceAsc: 'Menor precio',
    priceDesc: 'Mayor precio',
  },
  resultCount: {
    one: 'Mostrando {shown} de {total} producto',
    many: 'Mostrando {shown} de {total} productos',
  },
  loadMoreLabel: 'Ver más productos',
  emptyCollection: 'Sin productos',
};

async function render(
  props: Record<string, unknown> = {},
  slots: Record<string, string> = {},
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(ProductListing, {
    props: { products: [makeProduct()], copy: COPY, ...props },
    slots,
  });
}

describe('ProductListing', () => {
  it('shows its own count line by default, with the count of the page', async () => {
    const html = await render();
    expect(html).toContain('data-listing-count');
    expect(html).toContain('Mostrando 1 de 1 producto</p>');
  });

  it('announces its own count as it changes, as the Tienda and category pages always did', async () => {
    const html = await render();
    expect(html).toContain('<p data-listing-count aria-live="polite"');
  });

  it('leaves out its own count line when the page shows the count itself', async () => {
    const html = await render({ showCount: false });
    expect(html).not.toContain('data-listing-count');
    expect(html).toContain('data-listing-grid');
  });

  it('puts the summary slot in the sort row, before the sort menu', async () => {
    const html = await render(
      {},
      { summary: '<p data-search-summary>Resumen</p>' },
    );
    expect(html.indexOf('data-search-summary')).toBeGreaterThan(-1);
    expect(html.indexOf('data-search-summary')).toBeLessThan(
      html.indexOf('<div data-listing-sort-field'),
    );
  });

  it('leaves the summary slot out when the page gives none', async () => {
    const html = await render();
    expect(html).not.toContain('data-search-summary');
  });

  it('gives the empty state its own message, centred, when the page has no slot of its own', async () => {
    const html = await render({ emptyText: 'Nada aquí' });
    expect(html).toContain(
      '<p class="break-words text-center text-ink-muted">Nada aquí</p>',
    );
  });

  it('gives the empty state the content of its slot, and not the centred message', async () => {
    const html = await render(
      { emptyText: 'Nada aquí' },
      { empty: '<p data-search-empty-text>Sin resultados</p>' },
    );
    expect(html).toContain('<p data-search-empty-text>Sin resultados</p>');
    expect(html).not.toContain('text-center text-ink-muted">Nada aquí');
  });

  it('puts the count before the sort menu, on the same row', async () => {
    const html = await render();
    expect(html.indexOf('data-listing-count')).toBeLessThan(
      html.indexOf('<div data-listing-sort-field'),
    );
    expect(html).toContain(
      '<p data-listing-count aria-live="polite" class="whitespace-nowrap text-label leading-5 text-ink-muted sm:text-body sm:leading-[calc(1.25/0.875)]">',
    );
  });

  it('hides the sort menu without JavaScript by a media query, not a noscript block', async () => {
    const html = await render();
    expect(html).toContain(
      '<div data-listing-sort-field class="noscript:hidden ',
    );
    expect(html).not.toContain('<noscript');
  });

  it('hides the sort label on a phone, where the menu is a compact control, and shows it from sm', async () => {
    const html = await render();
    expect(html).toContain(
      'class="sr-only text-body font-medium text-ink sm:not-sr-only">',
    );
    expect(html).toContain('<select id="listing-sort" data-listing-sort');
  });

  it('offers the three orders, always in the same order, with the texts of the page', async () => {
    const html = await render();
    expect(
      [...html.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)</g)].map(
        ([, value, label]) => [value, label],
      ),
    ).toEqual([
      ['popular', 'Más pedidos'],
      ['price-asc', 'Menor precio'],
      ['price-desc', 'Mayor precio'],
    ]);
  });
});
