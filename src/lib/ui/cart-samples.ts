/**
 * For the CMS preview only (preview-reveal.ts, and Layout.astro for the sample lines). When the
 * person edits a cart text, the open cart draws a made-up screen that holds that text, from real
 * products of the catalog. A sample is only drawn: nothing of it is saved, and no button of it does
 * anything but close the cart. The visitor's own cart comes back when another field is edited, and
 * when none is.
 */

import { orderProductOf, productCartLine } from '../catalog/variant';
import type { CartCopy, CartSwitches } from '../checkout/browser-config';
import type { CartLine, Product } from '../commerce/types';
import {
  CART_SAMPLE_EVENT,
  type CartSample,
  type CartViewOptions,
  noticeSentences,
} from './cart-view';

/**
 * The four screens: a cart under the free-shipping amount (with its notices, the undo line and the
 * past orders open), the same cart over it, an emptied cart and a sent order.
 */
export type CartScreen = 'under' | 'over' | 'empty' | 'sent';

/** The screen that shows each field of the cart form, in the form's order. */
export const CART_SCREENS: ReadonlyMap<string, CartScreen> = new Map<
  keyof CartCopy | keyof CartSwitches,
  CartScreen
>([
  ['title', 'under'],
  ['clearLabel', 'under'],
  ['priceChanged', 'under'],
  ['itemRemoved', 'under'],
  ['unitPriceLabel', 'under'],
  ['undoRemoved', 'under'],
  ['undoLabel', 'under'],
  ['freeShippingRemaining', 'under'],
  ['showSubtotal', 'under'],
  ['subtotalLabel', 'under'],
  ['shippingLabel', 'under'],
  ['shippingPendingValue', 'under'],
  ['totalLabel', 'under'],
  ['showPaymentNote', 'under'],
  ['paymentNote', 'under'],
  ['checkoutLabel', 'under'],
  ['continueLabel', 'under'],
  ['ordersHeading', 'under'],
  ['orderStatusLabel', 'under'],
  ['freeShippingDone', 'over'],
  ['shippingFreeValue', 'over'],
  ['emptyLine1', 'empty'],
  ['emptyLine2', 'empty'],
  ['emptyButtonLabel', 'empty'],
  ['undoCleared', 'empty'],
  ['sentTitle', 'sent'],
  ['sentSummaryMore', 'sent'],
  ['sentBody', 'sent'],
  ['sentReopenLabel', 'sent'],
  ['sentRestoreLabel', 'sent'],
]);

/** One more than the sent summary lists, so its "and N more" line shows. */
const SENT_LINES = 4;

/** The reference of the sample order. */
const SAMPLE_REF = 'EJEMPLO';

/**
 * The lines the samples are made of, one unit each, from products that can be bought. The first is
 * the dearest one whose two units stay under the free-shipping amount (the cheapest when none does);
 * the others are the cheapest of the rest.
 */
export function cartSampleLines(
  products: readonly Product[],
  threshold: number | undefined,
): CartLine[] {
  const lines = products
    .flatMap((product) => {
      const variant = product.variants.find((v) => v.available);
      return variant
        ? [productCartLine(orderProductOf(product), variant, 1)]
        : [];
    })
    .sort((a, b) => a.price.amount - b.price.amount);
  const under = lines.findLast(
    (line) => threshold === undefined || line.price.amount * 2 < threshold,
  );
  const first = under ?? lines[0];
  if (!first) return [];
  return [first, ...lines.filter((line) => line !== first)].slice(
    0,
    SENT_LINES,
  );
}

/** The sample lines the page carries, or none when it carries no list of them. */
function linesOf(doc: Document): CartLine[] {
  const text = doc.getElementById('cart-preview-data')?.dataset.samples;
  const value: unknown = JSON.parse(text ?? '[]');
  return Array.isArray(value) ? (value as CartLine[]) : [];
}

/** What a screen shows, from the sample lines and the drawer's own options. Reads no saved data. */
function sampleScreen(
  screen: CartScreen,
  field: string,
  view: CartViewOptions,
  samples: readonly CartLine[],
  createdAt: number,
): ReturnType<CartSample> {
  const [product] = samples;
  if (!product) return undefined;
  const other = samples[1] ?? product;
  // A row a switch has turned off still shows while its own text is edited.
  const base: CartViewOptions = {
    ...view,
    showSubtotal: view.showSubtotal || field === 'subtotalLabel',
    showPaymentNote: view.showPaymentNote || field === 'paymentNote',
  };
  const order = (lines: CartLine[]) => [{ ref: SAMPLE_REF, lines, createdAt }];

  if (screen === 'empty') {
    const lines: CartLine[] = [];
    const removal = { title: undefined, before: lines, after: lines };
    return { lines, options: { ...base, removal } };
  }
  if (screen === 'sent') {
    const lines = Array.from({ length: SENT_LINES }, (_, index) => ({
      ...(samples[index % samples.length] ?? product),
    }));
    return {
      lines: [],
      options: { ...base, sentRef: SAMPLE_REF, lastOrders: order(lines) },
    };
  }

  const { threshold } = view;
  const needed =
    threshold === undefined
      ? 0
      : Math.ceil(threshold / product.price.amount) || 0;
  // One unit where two would already reach the amount, so the "still missing" text has a screen.
  const short =
    threshold !== undefined &&
    field !== 'unitPriceLabel' &&
    product.price.amount * 2 >= threshold;
  const quantity = screen === 'over' ? Math.max(2, needed) : short ? 1 : 2;
  const lines = [{ ...product, quantity }];
  const notices = noticeSentences(
    [
      {
        kind: 'price',
        title: product.title,
        variantTitle: product.variantTitle,
        price: product.price,
      },
      {
        kind: 'removed',
        title: other.title,
        variantTitle: other.variantTitle,
      },
    ],
    view.copy,
  );
  return {
    lines,
    options: {
      ...base,
      lastOrders: order(lines),
      ordersExpanded: true,
      removal: { title: other.title, before: lines, after: lines },
      notice: [...notices.keys()],
      noticeFields: notices,
    },
  };
}

/** The controls that close the cart or open it for real: a click on one ends the sample. */
const ENDS_SAMPLE =
  '#cart-button, [data-cart-line], #cart-close, #cart-continue, #cart-backdrop';

/**
 * Draws the samples on `doc`. The returned function takes the field being edited (undefined when it
 * is not a cart field), draws its screen or gives the cart back, and says whether a sample shows.
 */
export function startCartSamples(
  doc: Document,
  now: () => number = Date.now,
): (field: string | undefined) => boolean {
  // Kept for the page's life, so a redraw at each keystroke changes nothing but the texts.
  const createdAt = now();
  let showing = false;

  // The drawer draws the sample at each of its own redraws too, so a patch never flashes the cart.
  function draw(sample: CartSample | undefined): void {
    showing = sample !== undefined;
    doc.dispatchEvent(
      new CustomEvent(CART_SAMPLE_EVENT, { detail: sample ?? null }),
    );
  }

  // Before every button's own listener, so a sample's button never reaches WhatsApp, the saved cart,
  // the past orders or the analytics layer.
  doc.addEventListener(
    'click',
    (event) => {
      // Handled already: in Edit the CMS takes the click to open the field, and nothing else runs.
      if (!showing || event.defaultPrevented) return;
      const target = event.target as Element;
      if (target.closest(ENDS_SAMPLE)) {
        draw(undefined);
      } else if (target.closest('#cart-drawer')) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );

  return (field) => {
    const screen = field === undefined ? undefined : CART_SCREENS.get(field);
    if (field !== undefined && screen && linesOf(doc).length > 0) {
      draw((view) =>
        sampleScreen(screen, field, view, linesOf(doc), createdAt),
      );
    } else if (showing) {
      draw(undefined);
    }
    return showing;
  };
}
