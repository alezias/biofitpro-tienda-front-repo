// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cartLines, lastOrders } from '../cart';
import type { CartLine } from '../commerce/types';
import { type CheckoutHost, chooseCheckout } from './cart-checkout';

// A made-up hosted checkout, so these tests hold whatever is registered.
const hosted = vi.hoisted(() => ({ url: vi.fn(), load: vi.fn() }));
vi.mock('./hosted-checkouts', () => ({
  HOSTED_CHECKOUTS: new Map([['hosted', hosted.load]]),
}));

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
  hosted.url.mockReset();
  hosted.load.mockReset().mockResolvedValue(hosted.url);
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

  it('goes to the address a hosted checkout gives', async () => {
    const page = { href: '' };
    vi.stubGlobal('location', page);
    hosted.url.mockResolvedValue('https://shop.test/pay');
    const checkout = chooseCheckout('hosted', makeHost());
    // Fetched at the start, before any press.
    expect(hosted.load).toHaveBeenCalledTimes(1);
    checkout.send(cartLines.get());
    expect(checkout.checksPrices).toBe(false);
    expect(document.getElementById('cart-checkout-label')?.textContent).toBe(
      'Preparando…',
    );
    await vi.waitFor(() => expect(page.href).toBe('https://shop.test/pay'));
    expect(hosted.url.mock.calls).toEqual([[[line()]]]);
  });

  it('gives the button back when the shopper returns to the page as it was left', async () => {
    const page = { href: '' };
    vi.stubGlobal('location', page);
    hosted.url.mockResolvedValue('https://shop.test/pay');
    const comeBack = (persisted: boolean) => {
      const event = new Event('pageshow');
      Object.defineProperty(event, 'persisted', { value: persisted });
      window.dispatchEvent(event);
    };
    const button = document.getElementById(
      'cart-checkout',
    ) as HTMLButtonElement;
    const checkout = chooseCheckout('hosted', makeHost());
    // The checkouts of the tests before this one listen to the same window: let them settle first.
    comeBack(true);
    // Nothing was sent yet: a button that is off for another reason stays off.
    button.disabled = true;
    comeBack(true);
    expect(button.disabled).toBe(true);
    checkout.send(cartLines.get());
    await vi.waitFor(() => expect(page.href).toBe('https://shop.test/pay'));
    comeBack(false);
    expect(button.disabled).toBe(true);
    comeBack(true);
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe('Enviar pedido');
  });

  it.each([
    ['the provider refuses', () => hosted.url],
    ['its code cannot be fetched', () => hosted.load],
  ])('gives the button back with the message when %s', async (_, failing) => {
    failing().mockImplementation(async () => {
      throw new Error('sin stock');
    });
    const host = makeHost();
    chooseCheckout('hosted', host).send(cartLines.get());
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
