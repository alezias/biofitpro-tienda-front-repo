// No page scrolls sideways, at the phone and tablet widths where it used to happen and on a wide screen:
// the page is never wider than the window, also with the cart open.
import type { Page } from '@playwright/test';
import { addProduct, cartDrawer } from './support/cart';
import { categories, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

const WIDTHS = [320, 360, 390, 768, 1440];
const HEIGHT = 800;

interface Overflow {
  /** How far the page is wider than the window, in pixels: 0 or less is fine. */
  amount: number;
  /** The element reaching furthest to the right, with its right edge and how far that is past the window. */
  widest: string;
}

/** Measures the page's overflow and names the element that reaches furthest past the right edge of the window. */
async function overflow(page: Page): Promise<Overflow> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const root = document.documentElement;
    const width = root.clientWidth;
    const amount = Math.max(
      root.scrollWidth - width,
      document.body.scrollWidth - width,
    );
    // An element inside a scroll container, or a fixed one, can pass the edge without widening the page.
    const widensPage = (element: Element): boolean => {
      if (getComputedStyle(element).position === 'fixed') return false;
      for (
        let parent = element.parentElement;
        parent && parent !== root;
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent);
        if (style.overflowX !== 'visible' || style.position === 'fixed')
          return false;
      }
      return true;
    };
    // An element's own box or its overflowing content, whichever reaches further. A later element wins a tie, so
    // the deepest one is named, not the ancestors that only contain it.
    let widest: Element | undefined;
    let right = width;
    for (const element of document.body.querySelectorAll('*')) {
      const box = element.getBoundingClientRect();
      // A clipping element (a visually hidden label, say) does not show what overflows it.
      const clips = getComputedStyle(element).overflowX !== 'visible';
      const edge =
        box.left +
        (clips ? box.width : Math.max(box.width, element.scrollWidth));
      if (edge > width && edge >= right && widensPage(element)) {
        widest = element;
        right = edge;
      }
    }
    if (!widest) return { amount, widest: 'no single element found' };
    const name = widest.tagName.toLowerCase();
    const id = widest.id ? `#${widest.id}` : '';
    const classes = [...widest.classList].map((c) => `.${c}`).join('');
    return {
      amount,
      widest: `${name}${id}${classes} reaches ${Math.round(right)} px, ${Math.round(right - width)} px past the ${width} px window`,
    };
  });
}

interface Target {
  name: string;
  path: string;
  /** What to wait for once the page has loaded, when it fills in after load. */
  ready?: (page: Page) => Promise<void>;
}

function pagesToCheck(): Target[] {
  const [category] = categories();
  if (!category) throw new Error('The catalog has no category');
  return [
    { name: 'Inicio', path: '/' },
    { name: 'Tienda', path: '/tienda/' },
    { name: 'a category', path: `/tienda/${category.handle}/` },
    { name: 'a product', path: `/producto/${productWithFlavours().handle}/` },
    {
      name: 'search results',
      path: '/buscar/?q=proteina',
      // The results are hidden until the ranking is ready.
      ready: (page) =>
        expect(page.locator('html')).not.toHaveAttribute('data-search-pending'),
    },
    { name: 'Contacto', path: '/contacto/' },
    { name: 'Nosotros', path: '/nosotros/' },
    { name: 'the 404 page', path: '/no-existe-esta-pagina/' },
  ];
}

/** A wide fallback face, as a visitor without the site's font may get: text that fits in a narrow one can overflow. */
const WIDE_FONT =
  "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important }";

/** Fails on the first page wider than the window, naming the page and the widest element. */
async function expectNoSidewaysScroll(
  page: Page,
  wideFont: boolean,
): Promise<void> {
  for (const { name, path, ready } of pagesToCheck()) {
    await page.goto(path);
    await ready?.(page);
    if (wideFont) await page.addStyleTag({ content: WIDE_FONT });
    const { amount, widest } = await overflow(page);
    expect(
      amount,
      `${name} (${path}) is ${amount} px wider than the window. Widest: ${widest}`,
    ).toBeLessThanOrEqual(0);
  }
}

for (const width of WIDTHS) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: HEIGHT } });

    test('no page scrolls sideways', async ({ page }) => {
      await expectNoSidewaysScroll(page, false);
    });
  });
}

test.describe('at 320 px with a wide fallback font', () => {
  test.use({ viewport: { width: 320, height: HEIGHT } });

  test('no page scrolls sideways', async ({ page }) => {
    await expectNoSidewaysScroll(page, true);
  });
});

test.describe('with the cart open', () => {
  test.use({ viewport: { width: 320, height: HEIGHT } });

  test('a product page with a line in the cart does not scroll sideways', async ({
    page,
  }) => {
    const product = productWithFlavours();
    const variant = product.variants[0];
    if (!variant) throw new Error('The product has no variant');
    // Two units, so the line also shows the price of one unit.
    await addProduct(page, product, variant, 1);
    await expect(cartDrawer(page)).toBeInViewport();
    const { amount, widest } = await overflow(page);
    expect(
      amount,
      `the product page with a line in the cart is ${amount} px wider than the window. Widest: ${widest}`,
    ).toBeLessThanOrEqual(0);
  });
});
