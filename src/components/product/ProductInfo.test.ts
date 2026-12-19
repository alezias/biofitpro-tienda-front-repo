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
  contactTemplate: 'Hi {name} {phone} {message}',
  offersTemplate: 'Offers {phone}',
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
async function renderInfo(): Promise<Window['document']> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(ProductInfo, {
    props: { product: makeProduct(), copy: COPY },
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
