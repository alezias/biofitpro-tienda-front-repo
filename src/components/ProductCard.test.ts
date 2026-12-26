import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Product, ProductVariant } from '../lib/commerce';
import ProductCard from './ProductCard.astro';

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

// The card's settings; a test changes the brand fallback here, and the brand line's describe puts it back.
const setting = { brandFallback: CARD.brandFallback };

vi.mock('../lib/settings', async () => {
  const { fillStore } = await import('../lib/settings/values');
  return {
    fillStore,
    getSettings: async () => ({ ...CARD, ...setting }),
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

function variant(
  n: number,
  over: Partial<ProductVariant> = {},
): ProductVariant {
  return {
    id: `v${n}`,
    sku: `BFP-TST-${n}`,
    title: `Variante ${n}`,
    price: money(15),
    available: true,
    ...over,
  };
}

function makeProduct(over: Partial<Product> = {}): Product {
  return {
    id: 'p',
    handle: 'creatina',
    title: 'Creatina',
    sku: 'BFP-TST-000',
    description: '',
    images: [],
    price: money(15),
    variants: [variant(1)],
    tags: [],
    collectionHandles: [],
    ...over,
  };
}

async function render(product: Product): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(ProductCard, { props: { product } });
}

/** The first `<button>` or the quick link to the product, as one opening tag and its content. */
function action(html: string, tag: 'button' | 'a', labelled: RegExp): string {
  const found = [
    ...html.matchAll(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, 'g')),
  ].find((m) => labelled.test(m[0]));
  if (!found) throw new Error(`no ${tag} matches ${labelled}`);
  return found[0];
}

/** The classes of the sized pill, without the colour classes that tell the two kinds apart. */
function sizeClasses(markup: string): string[] {
  const cls = /class="([^"]*)"/.exec(markup)?.[1] ?? '';
  return cls
    .split(/\s+/)
    .filter((c) =>
      /^(h-|w-|px-|gap-|text-\[|font-|leading-|rounded|@\[|inline-flex|items-|justify-|shrink-0|border$)/.test(
        c,
      ),
    )
    .sort();
}

describe('ProductCard action pill', () => {
  it('keeps the short label at every width beside a "Desde" price', async () => {
    const html = await render(
      makeProduct({
        variants: [variant(1), variant(2, { price: money(25) })],
      }),
    );
    expect(html).toContain('Desde');
    const link = action(html, 'a', /Elegir/);
    expect(link).toMatch(/<span>Elegir<\/span>\s*<svg/);
    expect(link).not.toContain('Elegir sabor');
  });

  it('adds a one-option product with the "Agregar" pill and a plus icon', async () => {
    const html = await render(makeProduct());
    const button = action(html, 'button', /data-quick-add/);
    expect(button).toContain('data-cart-line=');
    expect(button).toContain('aria-label="Agregar Creatina al carrito"');
    expect(button).toContain('type="button"');
    expect(button).not.toMatch(/\sdisabled[\s>=]/);
    expect(button).toMatch(/>\s*Agregar\s*<svg/);
    expect(button).toContain('M12 5v14');
    expect(button).toContain('bg-primary ');
    expect(button).toContain('text-on-primary');
    expect(button).toContain('rounded-pill');
    expect(button).toContain('h-11');
  });

  it('links a product with flavors to its page with the "Elegir sabor" pill and an arrow icon', async () => {
    const html = await render(
      makeProduct({
        handle: 'whey-protein',
        title: 'Whey',
        variants: [variant(1), variant(2)],
      }),
    );
    expect(html).not.toContain('data-quick-add');
    const link = action(html, 'a', /Elegir/);
    expect(link).toContain('href="/producto/whey-protein/"');
    expect(link).toContain('aria-label="Elegir opciones de Whey"');
    expect(link).toContain(
      '<span class="@[16rem]:hidden">Elegir</span><span class="hidden @[16rem]:inline">Elegir sabor</span>',
    );
    expect(link).toMatch(/Elegir sabor<\/span>\s*<svg/);
    expect(link).toContain('M13 6l6 6-6 6');
    expect(link).toContain('bg-primary ');
    expect(link).toContain('text-on-primary');
    expect(link).toContain('hover:bg-primary-hover');
    expect(link).not.toContain('bg-primary-soft');
    expect(link).toContain('rounded-pill');
    expect(link).toContain('h-11');
    expect(link).not.toMatch(/>\s*Ver\s*</);
  });

  it('says "Elegir opción" on a wide card when the variants are options', async () => {
    const html = await render(
      makeProduct({
        variantKind: 'option',
        variants: [variant(1), variant(2)],
      }),
    );
    const link = action(html, 'a', /Elegir/);
    expect(link).toContain('>Elegir opción</span>');
    expect(link).not.toContain('Elegir sabor');
  });

  it('gives both pills the same size classes', async () => {
    const one = await render(makeProduct());
    const many = await render(
      makeProduct({ variants: [variant(1), variant(2)] }),
    );
    const add = sizeClasses(action(one, 'button', /data-quick-add/));
    const choose = sizeClasses(action(many, 'a', /Elegir/));
    expect(add.length).toBeGreaterThan(8);
    expect(choose).toEqual(add);
  });

  it('shows a sold-out product as a disabled pill with the sold-out text and no icon', async () => {
    const html = await render(
      makeProduct({ variants: [variant(1, { available: false })] }),
    );
    const button = action(html, 'button', /data-quick-add/);
    expect(button).toMatch(/\sdisabled[\s>=]/);
    expect(button).toContain('aria-label="Creatina: agotado"');
    expect(button).toMatch(/>\s*Agotado\s*<\/button>/);
    expect(button).not.toContain('<svg');
    expect(button).toContain('disabled:bg-line');
    expect(button).toContain('disabled:text-ink-muted');
  });

  it('keeps a sold-out product with choices as a disabled button, not a link', async () => {
    const html = await render(
      makeProduct({
        variants: [
          variant(1, { available: false }),
          variant(2, { available: false }),
        ],
      }),
    );
    const button = action(html, 'button', /data-quick-add/);
    expect(button).toMatch(/\sdisabled[\s>=]/);
    expect(button).toMatch(/>\s*Agotado\s*<\/button>/);
    expect(html).not.toContain('Elegir opciones');
  });

  it('stacks the pill under the price on a narrow card and puts it beside the price on a wide one', async () => {
    const html = await render(makeProduct());
    expect(html).toMatch(/class="@container group /);
    const row = /<div class="(mt-auto[^"]*)"/.exec(html)?.[1] ?? '';
    expect(row).toContain('flex-col');
    expect(row).toContain('@[16rem]:flex-row');
    expect(row).toContain('@[16rem]:justify-between');
    expect(action(html, 'button', /data-quick-add/)).toContain('w-full');
    expect(action(html, 'button', /data-quick-add/)).toContain(
      '@[16rem]:w-auto',
    );
    expect(action(html, 'button', /data-quick-add/)).toContain(
      '@[16rem]:min-w-28',
    );
  });
});

describe('ProductCard meta line', () => {
  it('clamps the meta line of a combo to two lines, with its text in full in the markup', async () => {
    const html = await render(
      makeProduct({
        isCombo: true,
        size: '4 lb',
        includes: ['Chupapanza', 'Seven-Lax', 'Bloom', 'Fibra'],
      }),
    );
    expect(html).toContain(
      '<p class="mt-1 line-clamp-2 text-label font-medium leading-5 text-ink-muted">4 lb · Chupapanza · Seven-Lax · Bloom +1</p>',
    );
  });
});

describe('ProductCard photo', () => {
  it('is decorative next to the title link, and the cart line keeps the alt text', async () => {
    const html = await render(
      makeProduct({
        images: [{ src: '/img/creatina.png', alt: 'Pote de creatina' }],
      }),
    );
    const photo = /<img\b[^>]*src="\/img\/creatina\.png"[^>]*>/.exec(html)?.[0];
    // An empty alt may be written as alt="" or as a bare alt: the same to a browser.
    expect(photo).toMatch(/\salt(="")?[\s>]/);
    expect(photo).not.toContain('Pote de creatina');
    expect(html).toContain('&quot;alt&quot;:&quot;Pote de creatina&quot;');
  });
});

describe('ProductCard brand line', () => {
  const BRAND_LINE =
    'class="min-h-4 text-caption font-medium uppercase leading-4 tracking-[0.04em] text-ink-muted"';

  afterEach(() => {
    setting.brandFallback = CARD.brandFallback;
  });

  it('shows the store name in the brand line of a card with no brand', async () => {
    const html = await render(makeProduct());
    expect(html).toContain(`<p ${BRAND_LINE}>BioFitPro</p>`);
  });

  it('keeps the brand of a branded card, without the store name', async () => {
    const html = await render(makeProduct({ brand: 'Optimum Nutrition' }));
    expect(html).toContain(`<p ${BRAND_LINE}>Optimum Nutrition</p>`);
    expect(html).not.toContain('BioFitPro');
  });

  it('fills the store placeholder of the brand fallback', async () => {
    setting.brandFallback = 'Vendido por {store}';
    const html = await render(makeProduct());
    expect(html).toContain(`<p ${BRAND_LINE}>Vendido por BioFitPro</p>`);
  });

  it('keeps an empty brand line, hidden from screen readers, when the fallback is empty', async () => {
    setting.brandFallback = '';
    const html = await render(makeProduct());
    expect(html).toContain(`<p ${BRAND_LINE} aria-hidden="true"></p>`);
  });
});

describe('ProductCard in the CMS preview', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const combo = () =>
    makeProduct({
      isCombo: true,
      includes: ['Chupapanza', 'Seven-Lax', 'Bloom', 'Fibra'],
    });
  const marks = (html: string) =>
    [...html.matchAll(/data-cms="([^"]*)"/g)].map((match) => match[1]);

  it('carries no mark outside the preview', async () => {
    vi.stubEnv('CMS_PREVIEW', '');
    expect(await render(combo())).not.toContain('data-cms');
  });

  it('names the badge, the unnamed items and the price', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    const html = await render(combo());
    expect(marks(html)).toEqual([
      'settings/product-card#badges.combo',
      'none',
      'products/creatina#variants',
    ]);
    // The badge takes clicks there, so that one opens its text.
    expect(html).toMatch(/pointer-events-auto[^"]*">Combo</);
  });

  it('names both labels of the choose button', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    const html = await render(
      makeProduct({ variants: [variant(1), variant(2)] }),
    );
    expect(marks(html)).toEqual([
      'products/creatina#variants',
      'settings/product-card#chooseShortLabel',
      'settings/product-card#chooseFlavorLabel',
    ]);
  });
});
