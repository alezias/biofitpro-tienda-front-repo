// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cartLines, lastOrders } from '../cart';
import { shopifyCheckoutUrl } from '../checkout/shopify-cart';
import type { CartLine } from '../commerce/types';
import { type CheckoutHost, chooseCheckout } from './cart-checkout';

vi.mock('../checkout/shopify-cart', () => ({ shopifyCheckoutUrl: vi.fn() }));

const line = (): CartLine => ({
  variantId: 'v1',
  productHandle: 'creatina',
  title: 'Creatina',
  variantTitle: 'Default Title',
  quantity: 2,
  price: { amount: 10, currency: 'USD' },
});

const makeHost = (phone = '593991234567') => {
  const config = {
    whatsapp: {
      phone,
      header: 'Pedido',
      orderRefTemplate: 'Ref {ref}',
      greetingTemplate: '',
      totalTemplate: '{total}',
      shippingFreeNote: '',
      shippingPendingNote: '',
      footer: '',
      lineTemplate: '{quantity} {title}',
      lineTemplateNoVariant: '{quantity} {title}',
      missingPhoneMessage: 'Falta el número',
      freeShippingThreshold: null,
      orderPrefix: 'BF',
    },
    copy: {
      checkoutLabel: 'Enviar pedido',
      checkoutPreparing: 'Preparando…',
      checkoutFailedPrefix: 'Falló: ',
      checkoutUnavailable: 'No disponible',
    },
  } as unknown as ReturnType<CheckoutHost['config']>;
  return {
    doc: document,
    config: () => config,
    showNote: vi.fn(),
    showSent: vi.fn(),
  };
};

/** The addresses of the links that were clicked. Nothing is opened. */
let opened: { href: string; target: string; rel: string }[] = [];

beforeEach(() => {
  opened = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    opened.push({ href: this.href, target: this.target, rel: this.rel });
  });
  document.body.innerHTML =
    '<button id="cart-checkout"><span id="cart-checkout-label">Enviar pedido</span></button>';
  cartLines.set([line()]);
  lastOrders.set([]);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('chooseCheckout', () => {
  it('opens WhatsApp with the order, saves it and shows the sent panel', () => {
    const host = makeHost();
    const checkout = chooseCheckout('whatsapp', host);
    checkout.send(cartLines.get());
    expect(checkout.checksPrices).toBe(true);
    const [order] = lastOrders.get();
    expect(opened).toEqual([
      {
        href: expect.stringMatching(/^https:\/\/wa\.me\/593991234567\?text=/),
        target: '_blank',
        rel: 'noopener',
      },
    ]);
    expect(host.showSent.mock.calls).toEqual([[order?.ref]]);
    expect(cartLines.get()).toEqual([]);
  });

  it('keeps the cart and says why when the store has no number', () => {
    const host = makeHost('');
    chooseCheckout('whatsapp', host).send(cartLines.get());
    expect(host.showNote.mock.calls).toEqual([['Falta el número']]);
    expect(opened).toEqual([]);
    expect(host.showSent).not.toHaveBeenCalled();
    expect(cartLines.get()).toEqual([line()]);
  });

  it('goes to the address Shopify gives', async () => {
    const page = { href: '' };
    vi.stubGlobal('location', page);
    vi.mocked(shopifyCheckoutUrl).mockResolvedValue('https://shop.test/pay');
    const checkout = chooseCheckout('shopify', makeHost());
    checkout.send(cartLines.get());
    expect(checkout.checksPrices).toBe(false);
    expect(document.getElementById('cart-checkout-label')?.textContent).toBe(
      'Preparando…',
    );
    await vi.waitFor(() => expect(page.href).toBe('https://shop.test/pay'));
  });

  it('gives the button back with the message when Shopify refuses', async () => {
    vi.mocked(shopifyCheckoutUrl).mockImplementation(async () => {
      throw new Error('sin stock');
    });
    const host = makeHost();
    chooseCheckout('shopify', host).send(cartLines.get());
    await vi.waitFor(() =>
      expect(host.showNote.mock.calls).toEqual([['Falló: sin stock']]),
    );
    const button = document.getElementById(
      'cart-checkout',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe('Enviar pedido');
  });

  it.each([undefined, '', 'whatsapp ', '__proto__'])(
    'says ordering is not available for %j',
    (name) => {
      const host = makeHost();
      const checkout = chooseCheckout(name, host);
      checkout.send(cartLines.get());
      expect(checkout.checksPrices).toBe(false);
      expect(host.showNote.mock.calls).toEqual([['No disponible']]);
      expect(opened).toEqual([]);
    },
  );
});
