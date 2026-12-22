import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { describe, expect, it, vi } from 'vitest';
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
): Promise<Window['document']> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(ProductInfo, {
    props: { product: makeProduct(), copy: { ...COPY, mobileBar } },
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

  it('draws the compact bar stuck, with its own frosted background, a labeled link and a strip with a marker after it', async () => {
    const doc = await renderInfo('compact');
    const bar = doc.querySelector('[data-product-bar]');
    expect(bar?.getAttribute('data-product-bar')).toBe('compact');
    expect(bar?.getAttribute('data-bar-state')).toBe('stuck');
    // Without scripts the classes are the labeled bar's: two rows, sticky, on a phone.
    expect(bar?.className).toContain('flex-wrap');
    expect(bar?.className).toContain('max-md:sticky');
    expect(bar?.className).not.toContain('max-md:flex-nowrap');
    // The frame is a part of its own, so that it can fade out; the bar has none.
    expect(bar?.className).not.toContain('bg-surface-raised');
    expect(bar?.className).not.toContain('max-md:border-t');
    const backdrop = bar?.querySelector('[data-bar-backdrop]');
    expect(backdrop?.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop?.className).toContain('bg-surface-raised/95');
    expect(backdrop?.className).toContain('border-t');
    expect(backdrop?.className).toContain('md:hidden');
    expect(bar?.firstElementChild).toBe(backdrop);

    // The strip and its marker follow the bar, outside it, and are not read out.
    const strip = doc.querySelector('[data-bar-strip]');
    expect(strip?.previousElementSibling).toBe(bar);
    expect(strip?.getAttribute('aria-hidden')).toBe('true');
    expect(
      [...(strip?.querySelectorAll('[data-bar-marker]') ?? [])].map((marker) =>
        marker.getAttribute('data-bar-marker'),
      ),
    ).toEqual(['land', 'leave']);
  });

  it('keeps the name on the compact WhatsApp link and draws its icon and label as separate parts', async () => {
    const doc = await renderInfo('compact');
    const link = doc.querySelector('[data-order-whatsapp] a');
    expect(link?.getAttribute('aria-label')).toBe('Order by WhatsApp');
    expect(link?.className).toContain('max-md:overflow-hidden');
    expect(link?.className).toContain('relative');
    expect(link?.className).not.toContain('max-md:size-12');
    const glyph = link?.querySelector('[data-bar-glyph]');
    expect(glyph?.querySelector('[data-bar-icon] svg')).not.toBeNull();
    expect(glyph?.querySelector('[data-bar-label]')?.textContent).toBe(
      'Order by WhatsApp',
    );
    expect(
      doc.querySelector('[data-order-whatsapp]')?.className.split(' '),
    ).toEqual(expect.arrayContaining(['flex', 'w-full']));
  });

  it('draws nothing of the morph for the labeled bar', async () => {
    const doc = await renderInfo('labeled');
    const bar = doc.querySelector('[data-product-bar]');
    expect(bar?.hasAttribute('data-bar-state')).toBe(false);
    expect(bar?.className).toContain('max-md:bg-surface-raised/95');
    expect(bar?.className).toContain('max-md:border-t');
    expect(bar?.className).toContain('max-md:backdrop-blur');
    expect(doc.querySelector('[data-bar-backdrop]')).toBeNull();
    expect(doc.querySelector('[data-bar-strip]')).toBeNull();
    expect(doc.querySelector('[data-bar-marker]')).toBeNull();
    expect(doc.querySelector('[data-bar-glyph]')).toBeNull();
  });

  it('gives both styles the same WhatsApp link, add button and stepper', async () => {
    const labeled = await renderInfo('labeled');
    const compact = await renderInfo('compact');
    const pick = (doc: Window['document'], selector: string) =>
      doc.querySelector(selector)?.getAttribute('href') ??
      doc.querySelector(selector)?.getAttribute('data-cart-line');
    expect(pick(compact, '[data-order-whatsapp] a')).toBe(
      pick(labeled, '[data-order-whatsapp] a'),
    );
    expect(pick(compact, '[data-add-to-cart]')).toBe(
      pick(labeled, '[data-add-to-cart]'),
    );
    expect(compact.querySelectorAll('[data-quantity] button').length).toBe(2);
    expect(compact.querySelectorAll('[data-order-whatsapp]').length).toBe(1);
  });
});

describe('ProductInfo desktop fold', () => {
  it('sets the title at 40/46 px from md up', async () => {
    const doc = await renderInfo();
    const classes = doc.querySelector('h1')?.className ?? '';
    expect(classes).toContain('md:text-[40px]');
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
