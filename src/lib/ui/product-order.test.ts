// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cartLines, lastOrders } from '../cart';
import type { OrderProduct } from '../catalog/variant';
import { whatsappTextUrl } from '../checkout/whatsapp';
import type { CartLine } from '../commerce/types';
import type { WhatsAppBrowserSettings } from '../settings';
import { SHOW_PRODUCT_EVENT } from './cart-view';
import { initProductOrder } from './product-order';

const WHATSAPP: WhatsAppBrowserSettings = {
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
  freeShippingThreshold: 40,
  orderPrefix: 'BF',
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
const textOf = (link: HTMLAnchorElement): string =>
  decodeURIComponent(link.href.split('?text=')[1] ?? '');

/** The order reference a link's message names. */
const refOf = (link: HTMLAnchorElement): string =>
  /BF-\d{4}-[A-Z2-9]{4}/.exec(textOf(link))?.[0] ?? '';

const greenLink = (root: HTMLElement): HTMLAnchorElement =>
  el<HTMLAnchorElement>(root, '[data-order-whatsapp] a');

/** The message of the order link, its random reference written as REF. */
const messageOf = (root: HTMLElement): string =>
  textOf(greenLink(root)).replace(refOf(greenLink(root)), 'REF');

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
      'Hola\nPedido: REF\n- 1 × Whey Protein (Chocolate) — $45.00 · BFP-PRO-001-CHOC\nEnvío gratis\nTotal: $45.00\nGracias',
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
        `Hola\nPedido: ${refOf(greenLink(root))}\n- 1 × Whey Protein (Chocolate) — $45.00 · BFP-PRO-001-CHOC\nEnvío gratis\nTotal: $45.00\nGracias`,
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
      'Hola\nPedido: REF\n- 1 × Whey Protein (Vainilla) — $38.00 · BFP-PRO-001-VAIN\nEnvío por confirmar\nTotal: $38.00\nGracias',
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
      'Hola\nPedido: REF\n- 3 × Whey Protein (Chocolate) — $135.00 · BFP-PRO-001-CHOC\nEnvío gratis\nTotal: $135.00\nGracias',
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
      'Hola\nPedido: REF\n- 1 × Whey Protein (Chocolate) — $45.00 · BFP-PRO-001-CHOC\nEnvío gratis\nTotal: $45.00\nGracias',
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
      'Hola\nPedido: REF\n- 1 × Whey Protein (Vainilla) — $38.00 · BFP-PRO-001-VAIN\nEnvío por confirmar\nTotal: $38.00\nGracias',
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
      'Hola\nPedido: REF\n- 2 × Whey Protein (Chocolate) — $90.00 · BFP-PRO-001-CHOC\nEnvío gratis\nTotal: $90.00\nGracias',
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
      'Hola\nPedido: REF\n- 2 × Whey Protein (Chocolate) — $90.00 · BFP-PRO-001-CHOC\nEnvío gratis\nTotal: $90.00\nGracias',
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

describe('initProductOrder: a CMS update of the page', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  /** Changes the page's data as a patch would, then announces it. */
  const update = (root: HTMLElement, variants: OrderProduct['variants']) => {
    root.dataset.product = JSON.stringify({ ...PRODUCT, variants });
    document.dispatchEvent(new Event('cms:updated'));
  };

  const [choc, vain, oreo] = PRODUCT.variants as [
    OrderProduct['variants'][number],
    OrderProduct['variants'][number],
    OrderProduct['variants'][number],
  ];
  const dearer = { ...vain, price: { amount: 41, currency: 'USD' } };

  it("orders to the number the preview's element holds now", () => {
    const root = mountOrderBox();
    const data = document.createElement('div');
    data.id = 'cart-preview-data';
    data.dataset.whatsapp = JSON.stringify(WHATSAPP);
    // The patch changes the element and not <body>, which keeps the built number.
    document.body.dataset.whatsapp = data.dataset.whatsapp;
    document.body.append(data);
    initProductOrder(root);

    data.dataset.whatsapp = JSON.stringify({
      ...WHATSAPP,
      phone: '593977777777',
    });
    document.dispatchEvent(new Event('cms:updated'));

    expect(new URL(greenLink(root).href).pathname).toBe('/593977777777');
  });

  it('stays on the chosen flavor and quantity with the new price everywhere', () => {
    const root = mountOrderBox();
    root.insertAdjacentHTML(
      'beforeend',
      '<dialog data-order-ask><div data-ask-order><a href="https://wa.me/593986424406">Pedir solo</a></div></dialog>',
    );
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report, () => []);
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();

    update(root, [choc, dearer, oreo]);

    expect(el(root, '[data-variant-current]').textContent).toBe('Vainilla');
    expect(el(root, '[data-product-price]').textContent).toBe('$41.00');
    expect(el(root, '[data-quantity] output').textContent).toBe('2');
    const message =
      'Hola\nPedido: REF\n- 2 × Whey Protein (Vainilla) — $82.00 · BFP-PRO-001-VAIN\nEnvío gratis\nTotal: $82.00\nGracias';
    expect(messageOf(root)).toBe(message);
    const askLink = el<HTMLAnchorElement>(root, '[data-ask-order] a');
    expect(askLink.href).toBe(greenLink(root).href);
    expect(cartLineOf(root)).toMatchObject({
      price: dearer.price,
      quantity: 2,
    });
    greenLink(root).click();
    expect(lastOrders.get()[0]?.lines[0]?.price).toEqual(dearer.price);
    // The page view of the start and this order: the update counts nothing.
    expect(report.mock.calls.map(([name]) => name)).toEqual([
      'view_item',
      'order_sent',
    ]);
  });

  it.each([
    ['gone', [choc, oreo]],
    ['sold out', [choc, { ...vain, available: false }, oreo]],
  ])(
    'takes the first flavor on sale when the chosen one is %s',
    (_, variants) => {
      const root = mountOrderBox();
      initProductOrder(root, WHATSAPP);
      el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
      update(root, variants);
      expect(el(root, '[data-variant-current]').textContent).toBe('Chocolate');
      expect(el(root, '[data-product-price]').textContent).toBe('$45.00');
    },
  );

  it('wires a flavor button added by the update', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP);
    el(root, 'fieldset').insertAdjacentHTML(
      'beforeend',
      '<button type="button" data-variant-id="v-new">Fresa</button>',
    );
    update(root, [
      ...PRODUCT.variants,
      { ...vain, id: 'v-new', title: 'Fresa' },
    ]);
    el<HTMLButtonElement>(root, '[data-variant-id="v-new"]').click();
    expect(el(root, '[data-variant-current]').textContent).toBe('Fresa');
  });
});

describe('initProductOrder: the question before ordering one product', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const line = (variantId: string, quantity: number): CartLine => ({
    variantId,
    sku: variantId,
    productHandle: 'other',
    title: 'Other',
    variantTitle: 'Other',
    price: { amount: 1, currency: 'USD' },
    quantity,
  });

  const SOLD_OUT: OrderProduct = {
    ...PRODUCT,
    variants: PRODUCT.variants.map((v) => ({ ...v, available: false })),
  };

  /** The box with the panel, wired to a cart that holds `cart`. */
  function mountAsk(cart: CartLine[], product: OrderProduct = PRODUCT) {
    const root = mountOrderBox(product);
    root.insertAdjacentHTML(
      'beforeend',
      `<dialog data-order-ask data-title-one="{count} producto" data-title-many="{count} productos">
        <div>
          <h2 data-ask-title></h2>
          <div data-ask-add><button type="button"><span data-ask-add-label data-add="Agregar" data-view="Ver carrito"></span></button></div>
          <div data-ask-order><a href="https://wa.me/593986424406">Pedir solo</a></div>
          <div data-ask-cancel><button type="button">Cancelar</button></div>
        </div>
      </dialog>`,
    );
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report, () => cart);
    report.mockClear();
    const added = vi.fn();
    el(root, '[data-add-to-cart] button').addEventListener('click', added);
    const dialog = el<HTMLDialogElement>(root, 'dialog');
    const order = el<HTMLAnchorElement>(root, '[data-order-whatsapp] a');
    /** Presses the order link; true when the browser would follow it. */
    const press = (link: HTMLAnchorElement = order): boolean =>
      link.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      );
    return { root, dialog, press, report, added };
  }

  it('opens WhatsApp at once with an empty cart, and counts the order', () => {
    const { dialog, press, report } = mountAsk([]);
    expect(press()).toBe(true);
    expect(dialog.open).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('asks with products in the cart, saying how many, and counts nothing yet', () => {
    const { root, dialog, press, report } = mountAsk([
      line('a', 1),
      line('b', 2),
    ]);
    expect(press()).toBe(false);
    expect(dialog.open).toBe(true);
    expect(el(root, '[data-ask-title]').textContent).toBe('3 productos');
    expect(el(root, '[data-ask-add-label]').textContent).toBe('Agregar');
    expect(report).not.toHaveBeenCalled();
  });

  it('adds with the page add button on the first choice, and closes', () => {
    const { root, dialog, press, report, added } = mountAsk([line('a', 1)]);
    press();
    expect(el(root, '[data-ask-title]').textContent).toBe('1 producto');
    el<HTMLButtonElement>(root, '[data-ask-add] button').click();
    expect(added).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it('only shows the cart when the chosen flavor is already in it', () => {
    const { root, press, added } = mountAsk([line('a', 1), line('v-choc', 1)]);
    const cartButton = document.createElement('button');
    cartButton.id = 'cart-button';
    document.body.appendChild(cartButton);
    const opened = vi.fn();
    cartButton.addEventListener('click', opened);
    press();
    expect(el(root, '[data-ask-add-label]').textContent).toBe('Ver carrito');
    el<HTMLButtonElement>(root, '[data-ask-add] button').click();
    expect(opened).toHaveBeenCalledTimes(1);
    expect(added).not.toHaveBeenCalled();
  });

  it('orders the one product with the chosen quantity on the second choice, and counts it', () => {
    const { root, dialog, press, report } = mountAsk([line('a', 1)]);
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    press();
    const link = el<HTMLAnchorElement>(root, '[data-ask-order] a');
    expect(link.getAttribute('href')).toBe(
      el(root, '[data-order-whatsapp] a').getAttribute('href'),
    );
    expect(press(link)).toBe(true);
    expect(dialog.open).toBe(false);
    expect(report.mock.calls).toEqual([
      [
        'order_sent',
        expect.objectContaining({
          items: [
            expect.objectContaining({ id: 'BFP-PRO-001-CHOC', quantity: 2 }),
          ],
        }),
      ],
    ]);
  });

  it('opens WhatsApp when the cart holds only this product in the chosen flavor', () => {
    const { dialog, press, report } = mountAsk([line('v-choc', 2)]);
    expect(press()).toBe(true);
    expect(dialog.open).toBe(false);
    expect(report.mock.calls.map(([name]) => name)).toEqual(['order_sent']);
  });

  it('asks when the cart has this product only in another flavor', () => {
    const { root, dialog, press, report } = mountAsk([line('v-vain', 1)]);
    expect(press()).toBe(false);
    expect(dialog.open).toBe(true);
    expect(el(root, '[data-ask-add-label]').textContent).toBe('Agregar');
    expect(report).not.toHaveBeenCalled();
  });

  it('opens WhatsApp for a sold-out product with other lines in the cart, and counts the order', () => {
    const { dialog, press, report } = mountAsk([line('a', 1)], SOLD_OUT);
    expect(press()).toBe(true);
    expect(dialog.open).toBe(false);
    expect(report.mock.calls.map(([name]) => name)).toEqual(['order_sent']);
  });

  it('still offers to see the cart for a sold-out product that is in it with others', () => {
    const { root, dialog, press } = mountAsk(
      [line('a', 1), line('v-choc', 1)],
      SOLD_OUT,
    );
    expect(press()).toBe(false);
    expect(dialog.open).toBe(true);
    expect(el(root, '[data-ask-add-label]').textContent).toBe('Ver carrito');
    expect(el<HTMLButtonElement>(root, '[data-ask-add] button').disabled).toBe(
      false,
    );
  });

  it('is closed when the page is left, so Back does not show it open', () => {
    const { dialog, press } = mountAsk([line('a', 1)]);
    press();
    window.dispatchEvent(new Event('pagehide'));
    expect(dialog.open).toBe(false);
  });

  it.each(['[data-ask-cancel] button', 'dialog'])(
    'closes on a click on %s, with nothing done',
    (target) => {
      const { root, dialog, press, report, added } = mountAsk([line('a', 1)]);
      press();
      el<HTMLElement>(root, '[data-ask-title]').click();
      expect(dialog.open).toBe(true);
      el<HTMLElement>(root, target).click();
      expect(dialog.open).toBe(false);
      expect(added).not.toHaveBeenCalled();
      expect(report).not.toHaveBeenCalled();
    },
  );

  it('says the quantity on the add button from two units on', () => {
    const root = mountOrderBox();
    el(root, '[data-add-to-cart] button').insertAdjacentHTML(
      'beforeend',
      '<span data-bar-add-count data-template="Agregar {count}"></span>',
    );
    initProductOrder(root, WHATSAPP, vi.fn());
    const target = el(root, '[data-add-to-cart]');
    expect(target.hasAttribute('data-bar-counted')).toBe(false);
    el<HTMLButtonElement>(root, '[data-quantity] button:last-of-type').click();
    expect(target.hasAttribute('data-bar-counted')).toBe(true);
    expect(el(root, '[data-bar-add-count]').textContent).toBe('Agregar 2');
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

  it('hands a compact buy bar to the bar script, which draws where the page is', () => {
    const root = mountOrderBox();
    root.insertAdjacentHTML(
      'beforeend',
      `<div data-product-bar="compact" data-bar-state="stuck"></div>
       <div data-bar-land></div>`,
    );
    // The browser draws the compact layouts, so the script drives them.
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    try {
      initProductOrder(root, WHATSAPP, vi.fn());
      expect(
        el(root, '[data-product-bar]').hasAttribute('data-bar-animate'),
      ).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('leaves a box with no compact bar alone', () => {
    const root = mountOrderBox();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    try {
      initProductOrder(root, WHATSAPP, vi.fn());
      expect(root.querySelector('[data-bar-animate]')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('initProductOrder: a direct order is saved', () => {
  const inCart: CartLine = {
    variantId: 'a',
    sku: 'a',
    productHandle: 'other',
    title: 'Other',
    variantTitle: 'Other',
    price: { amount: 1, currency: 'USD' },
    quantity: 1,
  };

  beforeEach(() => {
    document.body.innerHTML = '';
    cartLines.set([inCart]);
    lastOrders.set([]);
  });

  /** The box with no question panel, so the green link opens WhatsApp at once. */
  function mount() {
    const root = mountOrderBox();
    const report = vi.fn();
    initProductOrder(root, WHATSAPP, report);
    report.mockClear();
    const press = (): void => {
      greenLink(root).click();
    };
    const plus = el<HTMLButtonElement>(
      root,
      '[data-quantity] button:last-of-type',
    );
    const minus = el<HTMLButtonElement>(
      root,
      '[data-quantity] button:first-of-type',
    );
    return { root, report, press, plus, minus };
  }

  it('saves nothing until the link opens WhatsApp', () => {
    mount();
    expect(lastOrders.get()).toEqual([]);
  });

  it('saves the order under the number of its message, and leaves the cart alone', () => {
    const { root, press } = mount();
    const ref = refOf(greenLink(root));
    press();
    expect(ref).not.toBe('');
    expect(lastOrders.get()).toEqual([
      {
        ref,
        lines: [expect.objectContaining({ variantId: 'v-choc', quantity: 1 })],
        createdAt: expect.any(Number),
      },
    ]);
    expect(cartLines.get()).toEqual([inCart]);
  });

  it('keeps the number for the same flavor and quantity, also after choosing another', () => {
    const { root, press, plus, minus } = mount();
    const first = refOf(greenLink(root));
    press();
    press();
    plus.click();
    const second = refOf(greenLink(root));
    minus.click();
    press();
    expect(second).not.toBe(first);
    expect(lastOrders.get().map((order) => order.ref)).toEqual([first]);
  });

  it('makes a new order for another quantity and for another flavor', () => {
    const { root, press, plus } = mount();
    press();
    plus.click();
    press();
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    press();
    const saved = lastOrders.get();
    expect(new Set(saved.map((order) => order.ref)).size).toBe(3);
    expect(
      saved.map((o) => [o.lines[0]?.variantId, o.lines[0]?.quantity]),
    ).toEqual([
      ['v-vain', 2],
      ['v-choc', 2],
      ['v-choc', 1],
    ]);
  });

  it.each([
    [1, 1],
    [2, 0],
  ])('on mouse button %i counts and saves %i orders', (button, times) => {
    const { root, report } = mount();
    greenLink(root).dispatchEvent(
      new MouseEvent('auxclick', { bubbles: true, button }),
    );
    expect(lastOrders.get()).toHaveLength(times);
    expect(report).toHaveBeenCalledTimes(times);
  });

  it.each(['click', 'auxclick'])(
    'saves nothing when the question opens, and saves on a %s of its own link',
    (type) => {
      const root = mountOrderBox();
      root.insertAdjacentHTML(
        'beforeend',
        '<dialog data-order-ask><div data-ask-order><a href="https://wa.me/593986424406">Pedir solo</a></div></dialog>',
      );
      const report = vi.fn();
      initProductOrder(root, WHATSAPP, report);
      report.mockClear();
      greenLink(root).click();
      expect(lastOrders.get()).toEqual([]);
      const link = el<HTMLAnchorElement>(root, '[data-ask-order] a');
      link.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 1 }));
      expect(lastOrders.get().map((order) => order.ref)).toEqual([refOf(link)]);
      expect(report).toHaveBeenCalledTimes(1);
      expect(el<HTMLDialogElement>(root, 'dialog').open).toBe(false);
    },
  );

  it.each(['click', 'auxclick'])(
    'closes the question on a %s before the order is counted and saved, so a full storage cannot keep it open',
    (type) => {
      const root = mountOrderBox();
      root.insertAdjacentHTML(
        'beforeend',
        '<dialog data-order-ask><div data-ask-order><a href="https://wa.me/593986424406">Pedir solo</a></div></dialog>',
      );
      const dialog = el<HTMLDialogElement>(root, 'dialog');
      const openWhenCounted: boolean[] = [];
      initProductOrder(root, WHATSAPP, (name) => {
        if (name === 'order_sent') openWhenCounted.push(dialog.open);
      });
      greenLink(root).click();
      expect(dialog.open).toBe(true);
      el<HTMLAnchorElement>(root, '[data-ask-order] a').dispatchEvent(
        new MouseEvent(type, { bubbles: true, button: 1 }),
      );
      expect(openWhenCounted).toEqual([false]);
    },
  );

  /** The box opened from an address with this query. */
  const openedWith = (search: string): HTMLElement => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP, vi.fn(), () => [], search);
    return root;
  };
  const flavor = (root: HTMLElement): string | null =>
    el(root, '[data-variant-current]').textContent;

  it('starts on the variant the address names', () => {
    const root = openedWith('?sabor=v-vain');
    expect(flavor(root)).toBe('Vainilla');
    expect(cartLineOf(root)).toMatchObject({ variantId: 'v-vain' });
  });

  it.each(['?sabor=v-oreo', '?sabor=nope', '?sabor=__proto__', '?sabor=', ''])(
    'starts as usual for a sold-out or unknown variant in %j',
    (search) => {
      expect(flavor(openedWith(search))).toBe('Chocolate');
    },
  );

  /** Asks the page to show a product's variant, as a cart line's link does. True when the page took it. */
  const show = (handle: string, variantId: string): boolean =>
    !document.dispatchEvent(
      new CustomEvent(SHOW_PRODUCT_EVENT, {
        cancelable: true,
        detail: { handle, variantId },
      }),
    );

  it('picks the variant of its own product when a cart line asks, and keeps it for a sold-out one', () => {
    const root = openedWith('');
    expect(show('whey-protein', 'v-vain')).toBe(true);
    expect(flavor(root)).toBe('Vainilla');
    expect(show('whey-protein', 'v-oreo')).toBe(true);
    expect(flavor(root)).toBe('Vainilla');
  });

  it('leaves the link of another product to the browser', () => {
    mountOrderBox({ ...PRODUCT, handle: 'only-here' });
    expect(show('somewhere-else', 'v-vain')).toBe(false);
  });
});

describe("the price's mark for the CMS preview", () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const mark = (variantId: string) =>
    `products/whey-protein#variants[id=${variantId}].price.amount`;

  it('moves to the chosen flavor', () => {
    const root = mountOrderBox();
    const price = el<HTMLElement>(root, '[data-product-price]');
    price.dataset.cms = mark('v-choc');
    initProductOrder(root, WHATSAPP, vi.fn());
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    expect(price.getAttribute('data-cms')).toBe(mark('v-vain'));
  });

  it('is never added where the page wrote none', () => {
    const root = mountOrderBox();
    initProductOrder(root, WHATSAPP, vi.fn());
    el<HTMLButtonElement>(root, '[data-variant-id="v-vain"]').click();
    expect(root.querySelector('[data-cms]')).toBeNull();
  });
});
