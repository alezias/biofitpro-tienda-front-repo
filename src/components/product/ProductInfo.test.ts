import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { orderProductOf, productCartLine } from '../../lib/catalog/variant';
import { whatsappCheckoutUrl } from '../../lib/checkout/whatsapp';
import type { Product } from '../../lib/commerce';
import type { WhatsAppSettings } from '../../lib/settings/schema';
import ProductInfo from './ProductInfo.astro';

const WHATSAPP: WhatsAppSettings = {
  phone: '593999999999',
  header: 'Order:',
  orderRefTemplate: 'Ref: {ref}',
  orderStatusTemplate: 'Status {ref} {date} {time}',
  orderStatusDetailHeading: 'Detail:',
  greetingTemplate: 'Hi',
  lineTemplate: '- {qty} x {title} ({variant}) {lineTotal} {sku}',
  lineTemplateNoVariant: '- {qty} x {title} {lineTotal} {sku}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Shipping: free ({threshold})',
  shippingPendingNote: 'Shipping: confirmed later',
  contactTemplate: 'Hi {name} {message}',
  contactTemplateNoName: 'Hi {message}',
  offersTemplate: 'Offers',
  footer: 'Thanks',
  missingPhoneMessage: 'Missing phone',
};

vi.mock('../../lib/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/settings')>()),
  getWhatsApp: async () => WHATSAPP,
}));

// The copy keys the component draws.
const COPY = {
  flavorLegend: 'Flavor',
  optionLegend: 'Option',
  unavailableLabel: 'Sold out',
  benefitsTitle: 'Benefits',
  includesTitle: 'Includes',
  quantityLabel: 'Quantity',
  quantityDecrease: 'Minus one',
  quantityIncrease: 'Plus one',
  addToCart: 'Add to cart',
  orderWhatsapp: 'Order by WhatsApp',
  servingsTemplate: '{n} servings',
};

function makeProduct(): Product {
  const money = { amount: 10, currency: 'USD' };
  return {
    id: 'p1',
    handle: 'whey',
    title: 'Whey',
    sku: 'BFP-WHEY',
    description: '',
    images: [],
    price: money,
    variants: [
      {
        id: 'v1',
        sku: 'BFP-WHEY-1',
        title: 'Chocolate',
        price: money,
        available: true,
      },
      {
        id: 'v2',
        sku: 'BFP-WHEY-2',
        title: 'Vanilla',
        price: money,
        available: true,
      },
    ],
    tags: [],
    collectionHandles: [],
  };
}

/** Renders the component to HTML and parses it into a DOM, so the test queries elements, not strings. */
async function renderInfo(
  mobileBar?: 'labeled' | 'compact',
  product: Product = makeProduct(),
): Promise<Window['document']> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(ProductInfo, {
    props: { product, copy: { ...COPY, mobileBar } },
  });
  const doc = new Window().document;
  doc.body.innerHTML = html;
  return doc;
}

describe('ProductInfo order buttons', () => {
  it('draws one WhatsApp order element, in the same box as the add button', async () => {
    const doc = await renderInfo();

    const orders = doc.querySelectorAll('[data-order-whatsapp]');
    expect(orders.length).toBe(1);
    const add = doc.querySelector('[data-add-to-cart]');
    expect(orders[0]?.parentElement).toBe(add?.parentElement);
  });

  it('links to the checkout text of the first variant at quantity 1', async () => {
    const doc = await renderInfo();
    const order = orderProductOf(makeProduct());
    const [first] = order.variants;
    if (!first) throw new Error('fixture has no variant');

    const link = doc.querySelector('[data-order-whatsapp] a');
    expect(link?.getAttribute('href')).toBe(
      whatsappCheckoutUrl([productCartLine(order, first, 1)], WHATSAPP),
    );
  });
});

describe('ProductInfo mobile bar style', () => {
  it('draws the labeled bar when the page does not say', async () => {
    const doc = await renderInfo();
    expect(
      doc.querySelector('[data-product-bar]')?.getAttribute('data-product-bar'),
    ).toBe('labeled');
  });

  it('keeps the labeled WhatsApp button as it was: visible text, no aria-label, two rows', async () => {
    const doc = await renderInfo('labeled');
    const link = doc.querySelector('[data-order-whatsapp] a');
    expect(link?.textContent?.trim()).toBe('Order by WhatsApp');
    expect(link?.hasAttribute('aria-label')).toBe(false);
    const bar = doc.querySelector('[data-product-bar]');
    expect(bar?.className).toContain('flex-wrap');
    expect(bar?.className).not.toContain('max-md:flex-nowrap');
    expect(
      doc.querySelector('[data-order-whatsapp]')?.className.split(' '),
    ).toContain('w-full');
  });

  it('draws the compact bar stuck, with its own background, a labeled link and its mark after it', async () => {
    const doc = await renderInfo('compact');
    const bar = doc.querySelector('[data-product-bar]');
    expect(bar?.getAttribute('data-product-bar')).toBe('compact');
    expect(bar?.getAttribute('data-bar-state')).toBe('stuck');
    // Without scripts the classes are the labeled bar's: two rows, sticky, on a phone.
    expect(bar?.className).toContain('flex-wrap');
    expect(bar?.className).toContain('max-md:sticky');
    expect(bar?.className).not.toContain('max-md:flex-nowrap');
    // The frame is a part of its own, so that it can turn into the page's color; the bar has none.
    expect(bar?.className).not.toContain('bg-surface-raised');
    expect(bar?.className).not.toContain('max-md:border-t');
    const backdrop = bar?.querySelector('[data-bar-backdrop]');
    expect(backdrop?.getAttribute('aria-hidden')).toBe('true');
    const sheet = backdrop?.querySelector('[data-bar-sheet]');
    expect(sheet?.className).toContain('bg-surface-raised');
    expect(sheet?.className).toContain('border-t');
    expect(backdrop?.className).toContain('md:hidden');
    expect(bar?.firstElementChild).toBe(backdrop);

    // The mark follows the bar, outside it, and is not read out.
    const land = doc.querySelector('[data-bar-land]');
    expect(land?.previousElementSibling).toBe(bar);
    expect(land?.getAttribute('aria-hidden')).toBe('true');
    expect(bar?.querySelector('[data-bar-add-label]')).not.toBeNull();
  });

  it('names the compact WhatsApp link by the long and the short label it draws', async () => {
    const doc = await renderInfo('compact');
    const link = doc.querySelector('[data-order-whatsapp] a');
    expect(link?.hasAttribute('aria-label')).toBe(false);
    expect(link?.className).toContain('max-md:overflow-hidden');
    expect(link?.className).toContain('relative');
    expect(link?.className).not.toContain('max-md:size-12');
    // Each button has a tap layer and a color, both data-bar-fill, and the sliding moves both.
    expect(
      doc.querySelectorAll('[data-product-bar] [data-bar-fill]'),
    ).toHaveLength(4);
    const glyph = link?.querySelector('[data-bar-glyph]');
    expect(glyph?.querySelector('svg')).not.toBeNull();
    expect(glyph?.textContent?.trim()).toBe('Order by WhatsApp');
    // The content of this test has no short label, as content parsed before the field existed.
    expect(link?.querySelector('[data-bar-short]')?.textContent?.trim()).toBe(
      'Pedir solo esto',
    );
    expect(doc.querySelector('[data-order-ask]')?.textContent).toContain(
      '¿Cómo quieres pedir Whey?',
    );
    expect(
      doc.querySelector('[data-order-whatsapp]')?.className.split(' '),
    ).toEqual(expect.arrayContaining(['flex', 'w-full']));
  });
});

describe('ProductInfo compact press parts', () => {
  it('keeps the tap layer outside the press part, which holds the color and the label or icon', async () => {
    const doc = await renderInfo('compact');
    const buttons = [
      doc.querySelector('[data-add-to-cart] button'),
      doc.querySelector('[data-order-whatsapp] a'),
    ];
    for (const button of buttons) {
      const tapLayer = button?.querySelector('[data-bar-fill]');
      const press = button?.querySelector('[data-bar-press]');
      expect(tapLayer?.parentElement).toBe(button);
      expect(press?.querySelector('[data-bar-fill]')).not.toBeNull();
      expect(
        press?.querySelector('[data-bar-add-label], [data-bar-glyph]'),
      ).not.toBeNull();
    }
  });
});

describe('ProductInfo marks in the CMS preview', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('marks nothing outside the preview', async () => {
    vi.stubEnv('CMS_PREVIEW', '');
    const doc = await renderInfo('compact');
    expect(doc.querySelectorAll('[data-cms]')).toHaveLength(0);
  });

  it('names the add button and its count, and the compact WhatsApp button with the text it shows', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    const doc = await renderInfo('compact');
    expect(
      doc.querySelector('[data-add-to-cart] button')?.getAttribute('data-cms'),
    ).toBe('pages/product#addToCart');
    expect(
      doc.querySelector('[data-bar-add-count]')?.getAttribute('data-cms'),
    ).toBe('pages/product#addCountToCart');
    expect(
      doc.querySelector('[data-order-whatsapp] a')?.getAttribute('data-cms'),
    ).toBe('pages/product#orderWhatsapp');
    // The inner marks stay on the texts that the bar shows, long and short.
    expect(
      doc
        .querySelector('[data-bar-glyph] [data-cms]')
        ?.getAttribute('data-cms'),
    ).toBe('pages/product#orderWhatsapp');
    expect(
      doc
        .querySelector('[data-bar-short] [data-cms]')
        ?.getAttribute('data-cms'),
    ).toBe('pages/product#orderNow');
  });

  it('names the list of variants when the price is of one with no stored id', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    const product = makeProduct();
    const variants = product.variants.map((v) => ({ ...v, idFilled: true }));
    const doc = await renderInfo('compact', { ...product, variants });
    expect(
      doc.querySelector('[data-product-price]')?.getAttribute('data-cms'),
    ).toBe(`products/${product.handle}#variants`);
  });

  it('names the add button and the WhatsApp button of the labeled bar', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    const doc = await renderInfo('labeled');
    expect(
      doc.querySelector('[data-add-to-cart] button')?.getAttribute('data-cms'),
    ).toBe('pages/product#addToCart');
    expect(
      doc.querySelector('[data-order-whatsapp] a')?.getAttribute('data-cms'),
    ).toBe('pages/product#orderWhatsapp');
  });
});

describe('ProductInfo desktop fold', () => {
  it('sets the title at 40/46 px from md up', async () => {
    const doc = await renderInfo();
    const classes = doc.querySelector('h1')?.className ?? '';
    expect(classes).toContain('md:text-product-title-lg');
    expect(classes).toContain('md:leading-[46px]');
  });

  it('lists every benefit in two columns from lg, with no toggle to show more', async () => {
    const container = await AstroContainer.create();
    const product = {
      ...makeProduct(),
      benefits: ['a', 'b', 'c', 'd', 'e', 'f'],
    };
    const html = await container.renderToString(ProductInfo, {
      props: { product, copy: COPY },
    });
    const doc = new Window().document;
    doc.body.innerHTML = html;
    expect(doc.querySelectorAll('ul li').length).toBe(6);
    expect(doc.querySelector('ul')?.className).toContain('lg:grid-cols-2');
    expect(doc.querySelectorAll('[aria-expanded]').length).toBe(0);
  });
});
