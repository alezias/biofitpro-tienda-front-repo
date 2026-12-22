// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderProduct } from '../catalog/variant';
import { whatsappTextUrl } from '../checkout/whatsapp';
import type { WhatsAppSettings } from '../settings/schema';
import { initProductOrder } from './product-order';

const WHATSAPP: WhatsAppSettings = {
  phone: '593986424406',
  header: 'Hola',
  orderRefTemplate: 'Pedido: {ref}',
  orderStatusTemplate:
    '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
  orderStatusDetailHeading: 'Detalle del pedido:',
  greetingTemplate: 'Hola',
  lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
  lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío gratis',
  shippingPendingNote: 'Envío por confirmar',
  contactTemplate: 'Contacto',
  contactTemplateNoName: 'Contacto sin nombre',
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
    <div data-add-to-cart data-quick-add>
      <button type="button">Agregar al carrito</button>
    </div>
    <div data-order-whatsapp><a href="https://wa.me/593986424406">Pedir por WhatsApp</a></div>
  `;
  root.dataset.product = JSON.stringify(product);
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

/** The cart line the add button carries for the cart's click handler, as parsed JSON. */
const cartLineOf = (root: HTMLElement): unknown =>
  JSON.parse(
    el<HTMLElement>(root, '[data-add-to-cart]').dataset.cartLine ?? 'null',
  );

describe('initProductOrder', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    delete document.body.dataset.whatsapp;
  });

  it('starts on the first available variant with the quantity at 1', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    expect(el(root, '[data-quantity] output').textContent).toBe('1');
    expect(messageOf(root)).toBe(
      'Hola\n- 1 × Whey Protein (Chocolate) — $45.00 · BFP-PRO-001-CHOC\nTotal: $45.00\nGracias',
    );
    expect(cartLineOf(root)).toEqual({
      variantId: 'v-choc',
      sku: 'BFP-PRO-001-CHOC',
      productHandle: 'whey-protein',
      title: 'Whey Protein',
      variantTitle: 'Chocolate',
      image: { src: '/img/whey.webp', alt: 'Whey' },
      price: { amount: 45, currency: 'USD' },
      quantity: 1,
    });
  });

  it('links to WhatsApp with the exact order message, built by the checkout link builder', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    expect(
      el<HTMLAnchorElement>(root, '[data-order-whatsapp] a').getAttribute(
        'href',
      ),
    ).toBe(
      whatsappTextUrl(
        '593986424406',
        'Hola\n- 1 × Whey Protein (Chocolate) — $45.00 · BFP-PRO-001-CHOC\nTotal: $45.00\nGracias',
      ),
    );
  });

  it('moves the choice, the price, the pressed chip and the message to the picked variant', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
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
      'Hola\n- 1 × Whey Protein (Vainilla) — $38.00 · BFP-PRO-001-VAIN\nTotal: $38.00\nGracias',
    );
  });

  it('ignores a click on a variant that cannot be bought', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    el<HTMLButtonElement>(root, '[data-variant-id="v-oreo"]').click();
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
  });

  it('changes the quantity with the stepper; the message and the add button follow it', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    expect(el(root, '[data-quantity] output').textContent).toBe('3');
    expect(messageOf(root)).toBe(
      'Hola\n- 3 × Whey Protein (Chocolate) — $135.00 · BFP-PRO-001-CHOC\nTotal: $135.00\nGracias',
    );
    expect(cartLineOf(root)).toMatchObject({
      variantId: 'v-choc',
      quantity: 3,
    });
  });

  it('keeps the quantity at 1 when the minus button is pressed at 1', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    el<HTMLButtonElement>(root, '[data-quantity] button:first-of-type').click();
    expect(el(root, '[data-quantity] output').textContent).toBe('1');
    expect(cartLineOf(root)).toMatchObject({ quantity: 1 });
  });

  it('puts the chosen variant and quantity on the add button for the cart handler', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    const addTarget = el<HTMLElement>(root, '[data-add-to-cart]');
    expect(addTarget.hasAttribute('data-quick-add')).toBe(true);
    expect(cartLineOf(root)).toEqual({
      variantId: 'v-vain',
      sku: 'BFP-PRO-001-VAIN',
      productHandle: 'whey-protein',
      title: 'Whey Protein',
      variantTitle: 'Vainilla',
      image: { src: '/img/whey.webp', alt: 'Whey' },
      price: { amount: 38, currency: 'USD' },
      quantity: 2,
    });
  });

  it('disables the add button when no variant can be bought', () => {
    const soldOut: OrderProduct = {
      ...PRODUCT,
      variants: PRODUCT.variants.map((v) => ({ ...v, available: false })),
    };
    const root = mountOrderBox(soldOut);
    initProductOrder(root, WHATSAPP);
    expect(
      el<HTMLButtonElement>(root, '[data-add-to-cart] button').disabled,
    ).toBe(true);
  });

  it('reads the WhatsApp settings from <body> when none are passed', () => {
    document.body.dataset.whatsapp = JSON.stringify({
      ...WHATSAPP,
      freeShippingThreshold: 30,
    });
    const root = mountOrderBox();
    initProductOrder(root);
    expect(messageOf(root)).toBe(
      'Hola\n- 1 × Whey Protein (Chocolate) — $45.00 · BFP-PRO-001-CHOC\nTotal: $45.00\nGracias',
    );
  });

  it('does nothing when its product data is missing', () => {
    const root = mountOrderBox();
    delete root.dataset.product;
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    expect(
      el<HTMLElement>(root, '[data-add-to-cart]').hasAttribute(
        'data-cart-line',
      ),
    ).toBe(false);
  });

  it('does nothing when its product data is not JSON', () => {
    const root = mountOrderBox();
    root.dataset.product = '{not json';
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(
      el<HTMLElement>(root, '[data-add-to-cart]').hasAttribute(
        'data-cart-line',
      ),
    ).toBe(false);
  });

  it('does nothing when the product data is the JSON value null', () => {
    const root = mountOrderBox();
    root.dataset.product = 'null';
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    expect(
      el<HTMLElement>(root, '[data-add-to-cart]').hasAttribute(
        'data-cart-line',
      ),
    ).toBe(false);
  });

  it('does nothing when the product lists its variants as something other than a list', () => {
    const root = mountOrderBox();
    root.dataset.product = JSON.stringify({ ...PRODUCT, variants: 'v-choc' });
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    expect(
      el<HTMLElement>(root, '[data-add-to-cart]').hasAttribute(
        'data-cart-line',
      ),
    ).toBe(false);
  });

  it('does nothing when the product has no variants', () => {
    const root = mountOrderBox();
    root.dataset.product = JSON.stringify({ ...PRODUCT, variants: [] });
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(
      el<HTMLElement>(root, '[data-add-to-cart]').hasAttribute(
        'data-cart-line',
      ),
    ).toBe(false);
  });

  it('starts on the first buyable variant when the first one is sold out', () => {
    const root = mountOrderBox({
      ...PRODUCT,
      variants: PRODUCT.variants.filter((v) => v.id !== 'v-choc').reverse(),
    });
    initProductOrder(root, WHATSAPP);
    expect(el(root, '[data-variant-current]').textContent).toBe('Vainilla');
    expect(el(root, '[data-product-price]').textContent).toBe('$38.00');
    expect(
      el(root, '[data-variant-id="v-vain"]').getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      el(root, '[data-variant-id="v-oreo"]').getAttribute('aria-pressed'),
    ).toBe('false');
    expect(messageOf(root)).toBe(
      'Hola\n- 1 × Whey Protein (Vainilla) — $38.00 · BFP-PRO-001-VAIN\nTotal: $38.00\nGracias',
    );
  });

  it('enables the add button when the first variant can be bought', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    expect(
      el<HTMLButtonElement>(root, '[data-add-to-cart] button').disabled,
    ).toBe(false);
  });

  it('ignores a chip whose variant the product does not list, and keeps the stepper working', () => {
    const root = mountOrderBox();
    root.insertAdjacentHTML(
      'afterbegin',
      '<button type="button" data-variant-id="v-ghost" aria-pressed="false">Fantasma</button>',
    );
    initProductOrder(root, WHATSAPP);
    el<HTMLButtonElement>(root, '[data-variant-id="v-ghost"]').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
    expect(el(root, '[data-quantity] output').textContent).toBe('2');
    expect(messageOf(root)).toBe(
      'Hola\n- 2 × Whey Protein (Chocolate) — $90.00 · BFP-PRO-001-CHOC\nTotal: $90.00\nGracias',
    );
  });

  it('works on a box with only the variant chips, without a price, link, stepper or add button', () => {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    root.dataset.product = JSON.stringify(PRODUCT);
    root.innerHTML = [
      '<button type="button" data-variant-id="v-choc" aria-pressed="false">Chocolate</button>',
      '<button type="button" data-variant-id="v-vain" aria-pressed="false">Vainilla</button>',
    ].join('');
    document.body.appendChild(root);
    initProductOrder(root, WHATSAPP);
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    expect(
      el(root, '[data-variant-id="v-vain"]').getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      el(root, '[data-variant-id="v-choc"]').getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('lowers the quantity with the minus button, and the message follows', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    const plus = el<HTMLButtonElement>(
      root,
      '[data-quantity] button:last-of-type',
    );
    plus.click();
    plus.click();
    el<HTMLButtonElement>(root, '[data-quantity] button:first-of-type').click();
    expect(el(root, '[data-quantity] output').textContent).toBe('2');
    expect(messageOf(root)).toBe(
      'Hola\n- 2 × Whey Protein (Chocolate) — $90.00 · BFP-PRO-001-CHOC\nTotal: $90.00\nGracias',
    );
    expect(cartLineOf(root)).toMatchObject({ quantity: 2 });
  });

  it('stops the quantity at 99', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    const plus = el<HTMLButtonElement>(
      root,
      '[data-quantity] button:last-of-type',
    );
    for (let i = 0; i < 120; i += 1) plus.click();
    expect(el(root, '[data-quantity] output').textContent).toBe('99');
    expect(cartLineOf(root)).toMatchObject({ quantity: 99 });
  });
});

describe('initProductOrder: analytics', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    delete document.body.dataset.whatsapp;
  });

  it('reports the view of the product with its first available variant, once', () => {
    const root = mountOrderBox();
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report);
    expect(report.mock.calls).toEqual([
      [
        'view_item',
        {
          items: [
            {
              id: 'BFP-PRO-001-CHOC',
              name: 'Whey Protein',
              variant: 'Chocolate',
              price: 45,
              quantity: 1,
            },
          ],
          value: 45,
          currency: 'USD',
        },
      ],
    ]);
  });

  it('reports the order of the WhatsApp link with the variant and quantity chosen then', () => {
    const root = mountOrderBox();
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report);
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    report.mockClear();
    el<HTMLAnchorElement>(root, '[data-order-whatsapp] a').click();
    expect(report.mock.calls).toEqual([
      [
        'order_sent',
        {
          items: [
            {
              id: 'BFP-PRO-001-VAIN',
              name: 'Whey Protein',
              variant: 'Vainilla',
              price: 38,
              quantity: 2,
            },
          ],
          value: 76,
          currency: 'USD',
        },
      ],
    ]);
  });

  it('reports nothing for a click on the other controls', () => {
    const root = mountOrderBox();
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report);
    report.mockClear();
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    el<HTMLButtonElement>(root, '[data-add-to-cart] button').click();
    expect(report).not.toHaveBeenCalled();
  });

  it('reports nothing when the box has no product data', () => {
    const root = mountOrderBox();
    delete root.dataset.product;
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report);
    expect(report).not.toHaveBeenCalled();
  });

  it('reports to the analytics layer by default, which is a no-op while it is off', () => {
    const root = mountOrderBox();
    expect(() => initProductOrder(root, WHATSAPP)).not.toThrow();
  });

  it('hands a compact buy bar to the bar script, which watches its marker', () => {
    const root = mountOrderBox();
    root.insertAdjacentHTML(
      'beforeend',
      `<div data-product-bar="compact" data-bar-state="stuck"><span data-bar-backdrop></span><span data-bar-label></span></div>
       <div data-bar-strip><span data-bar-marker></span></div>`,
    );
    const observe = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = observe;
        disconnect = vi.fn();
      },
    );
    // The browser draws the compact layouts, so the script drives them.
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    try {
      initProductOrder(root, WHATSAPP, vi.fn());
      expect(observe).toHaveBeenCalledTimes(1);
      expect(observe).toHaveBeenCalledWith(el(root, '[data-bar-marker]'));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('watches no marker for a box with no compact bar', () => {
    const root = mountOrderBox();
    const observe = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = observe;
      },
    );
    try {
      initProductOrder(root, WHATSAPP, vi.fn());
      expect(observe).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
