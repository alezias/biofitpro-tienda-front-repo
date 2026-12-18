// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { cartLines } from '../cart';
import type { OrderProduct } from '../catalog/variant';
import type { WhatsAppSettings } from '../settings/schema';
import { initProductOrder } from './product-order';

const WHATSAPP: WhatsAppSettings = {
  phone: '593986424406',
  header: 'Hola',
  greetingTemplate: 'Hola',
  lineTemplate: '• {qty} × {title} ({variant}) — SKU {sku} — {lineTotal}',
  lineTemplateNoVariant: '• {qty} × {title} — SKU {sku} — {lineTotal}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío gratis',
  shippingPendingNote: 'Envío por confirmar',
  contactTemplate: 'Contacto',
  offersTemplate: 'Ofertas',
  footer: 'Gracias',
  missingPhoneMessage: 'Falta el número',
};

const PRODUCT: OrderProduct = {
  handle: 'whey-protein',
  title: 'Whey Protein',
  sku: 'BFP-PRO-001',
  image: { src: '/img/whey.webp', alt: 'Whey' },
  variants: [
    {
      id: 'v-choc',
      sku: 'BFP-PRO-001-CHOC',
      title: 'Chocolate',
      price: { amount: 45, currency: 'USD' },
      available: true,
    },
    {
      id: 'v-vain',
      sku: 'BFP-PRO-001-VAIN',
      title: 'Vainilla',
      price: { amount: 38, currency: 'USD' },
      available: true,
    },
    {
      id: 'v-oreo',
      sku: 'BFP-PRO-001-OREO',
      title: 'Oreo',
      price: { amount: 40, currency: 'USD' },
      available: false,
    },
  ],
};

/** The order box as the page draws it: first available variant chosen, quantity 1. */
function mountOrderBox(product: OrderProduct = PRODUCT): HTMLElement {
  const root = document.createElement('div');
  const chips = product.variants
    .map(
      (v, i) =>
        `<button type="button" data-variant-id="${v.id}" aria-pressed="${i === 0 ? 'true' : 'false'}"${v.available ? '' : ' disabled'}>${v.title}</button>`,
    )
    .join('');
  root.innerHTML = `
    <fieldset>
      <legend>Sabor · <span data-variant-current>${product.variants[0]?.title ?? ''}</span></legend>
      ${chips}
    </fieldset>
    <span data-product-price>$45.00</span>
    <div data-quantity>
      <button type="button">−</button>
      <output>1</output>
      <button type="button">+</button>
    </div>
    <div data-add-to-cart><button type="button">Agregar al carrito</button></div>
    <div data-order-whatsapp><a href="https://wa.me/593986424406">Pedir por WhatsApp</a></div>
  `;
  root.dataset.product = JSON.stringify(product);
  root.dataset.whatsapp = JSON.stringify(WHATSAPP);
  document.body.appendChild(root);
  return root;
}

const el = <T extends Element>(root: HTMLElement, selector: string): T => {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`missing ${selector}`);
  return found;
};

/** The message in a wa.me link, decoded. */
const messageOf = (root: HTMLElement): string =>
  decodeURIComponent(
    el<HTMLAnchorElement>(root, '[data-order-whatsapp] a').href.split(
      '?text=',
    )[1] ?? '',
  );

describe('initProductOrder', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    cartLines.set([]);
  });

  it('starts on the first available variant with the quantity at 1', () => {
    const root = mountOrderBox();
    initProductOrder(root);
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    expect(el(root, '[data-quantity] output').textContent).toBe('1');
    expect(messageOf(root)).toBe(
      'Hola\n\n• 1 × Whey Protein (Chocolate) — SKU BFP-PRO-001-CHOC — $45.00\n\nTotal: $45.00\nGracias',
    );
  });

  it('moves the choice, the price, the pressed chip and the message to the picked variant', () => {
    const root = mountOrderBox();
    initProductOrder(root);
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    expect(el(root, '[data-variant-current]').textContent).toBe('Vainilla');
    expect(el(root, '[data-product-price]').textContent).toBe('$38.00');
    expect(
      el(root, '[data-variant-id="v-vain"]').getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      el(root, '[data-variant-id="v-choc"]').getAttribute('aria-pressed'),
    ).toBe('false');
    expect(messageOf(root)).toBe(
      'Hola\n\n• 1 × Whey Protein (Vainilla) — SKU BFP-PRO-001-VAIN — $38.00\n\nTotal: $38.00\nGracias',
    );
  });

  it('ignores a click on a variant that cannot be bought', () => {
    const root = mountOrderBox();
    initProductOrder(root);
    el<HTMLButtonElement>(root, '[data-variant-id="v-oreo"]').click();
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
  });

  it('changes the quantity with the stepper and the message follows it', () => {
    const root = mountOrderBox();
    initProductOrder(root);
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    expect(el(root, '[data-quantity] output').textContent).toBe('3');
    expect(messageOf(root)).toBe(
      'Hola\n\n• 3 × Whey Protein (Chocolate) — SKU BFP-PRO-001-CHOC — $135.00\n\nTotal: $135.00\nGracias',
    );
  });

  it('keeps the quantity at 1 when the minus button is pressed at 1', () => {
    const root = mountOrderBox();
    initProductOrder(root);
    el<HTMLButtonElement>(root, '[data-quantity] button:first-of-type').click();
    expect(el(root, '[data-quantity] output').textContent).toBe('1');
  });

  it('adds the chosen variant and quantity to the cart', () => {
    const root = mountOrderBox();
    initProductOrder(root);
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    el<HTMLButtonElement>(root, '[data-add-to-cart] button').click();
    expect(cartLines.get()).toEqual([
      {
        variantId: 'v-vain',
        sku: 'BFP-PRO-001-VAIN',
        productHandle: 'whey-protein',
        title: 'Whey Protein',
        variantTitle: 'Vainilla',
        image: { src: '/img/whey.webp', alt: 'Whey' },
        price: { amount: 38, currency: 'USD' },
        quantity: 2,
      },
    ]);
  });

  it('disables the add button when no variant can be bought', () => {
    const soldOut: OrderProduct = {
      ...PRODUCT,
      variants: PRODUCT.variants.map((v) => ({ ...v, available: false })),
    };
    const root = mountOrderBox(soldOut);
    initProductOrder(root);
    expect(
      el<HTMLButtonElement>(root, '[data-add-to-cart] button').disabled,
    ).toBe(true);
    el<HTMLButtonElement>(root, '[data-add-to-cart] button').click();
    expect(cartLines.get()).toEqual([]);
  });

  it('does nothing when its data is missing', () => {
    const root = mountOrderBox();
    delete root.dataset.product;
    initProductOrder(root);
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    expect(
      el<HTMLAnchorElement>(root, '[data-order-whatsapp] a').getAttribute(
        'href',
      ),
    ).toBe('https://wa.me/593986424406');
  });

  it('does nothing when its data is not JSON', () => {
    const root = mountOrderBox();
    root.dataset.whatsapp = '{not json';
    initProductOrder(root);
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
  });
});
