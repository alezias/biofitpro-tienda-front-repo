import { describe, expect, it } from 'vitest';
import type { Product, ProductVariant } from '../commerce';
import { usd } from '../money';
import {
  type CountWords,
  cardBadges,
  cardMeta,
  comboContents,
  countLabel,
  hasChoices,
  priceIsFrom,
} from './card';

const makeWords = (): CountWords => ({
  flavor: { one: '{n} sabor', many: '{n} sabores' },
  option: { one: '{n} opción', many: '{n} opciones' },
  product: { one: '{n} producto', many: '{n} productos' },
  more: '+{n}',
});

const money = (amount: number) => ({ amount, currency: 'USD' });

function variant(
  n: number,
  over: Partial<ProductVariant> = {},
): ProductVariant {
  return {
    id: `v${n}`,
    sku: `BFP-TST-${n}`,
    title: `Variante ${n}`,
    price: money(15),
    available: true,
    ...over,
  };
}

function makeProduct(over: Partial<Product> = {}): Product {
  return {
    id: 'p',
    handle: 'p',
    title: 'Producto',
    sku: 'BFP-TST-000',
    description: '',
    images: [],
    price: money(15),
    variants: [variant(1)],
    tags: [],
    collectionHandles: [],
    ...over,
  };
}

describe('usd', () => {
  it.each([
    [15, '$15.00'],
    [12.5, '$12.50'],
    [0, '$0.00'],
  ])('formats %d as %s', (amount, text) => {
    expect(usd(amount)).toBe(text);
  });
});

describe('priceIsFrom', () => {
  it('is false when every variant costs the product price', () => {
    const p = makeProduct({ variants: [variant(1), variant(2)] });
    expect(priceIsFrom(p)).toBe(false);
  });

  it('is true when one variant costs more than the lowest price', () => {
    const p = makeProduct({
      variants: [variant(1), variant(2, { price: money(18) })],
    });
    expect(priceIsFrom(p)).toBe(true);
  });
});

describe('countLabel', () => {
  it.each([
    [0, '0 productos'],
    [1, '1 producto'],
    [2, '2 productos'],
    [45, '45 productos'],
  ])('writes %i as "%s"', (count, label) => {
    expect(countLabel(count, makeWords().product)).toBe(label);
  });

  it('puts the number where the text says, in another language too', () => {
    expect(countLabel(3, { one: 'one item', many: 'items: {n}' })).toBe(
      'items: 3',
    );
  });
});

describe('cardMeta', () => {
  it('shows the size alone when the product has no choices', () => {
    expect(cardMeta(makeProduct({ size: '120 cápsulas' }), makeWords())).toBe(
      '120 cápsulas',
    );
  });

  it('shows the size, then the flavor count in plural', () => {
    const p = makeProduct({
      size: '4 lb',
      variantKind: 'flavor',
      variants: [variant(1), variant(2)],
    });
    expect(cardMeta(p, makeWords())).toBe('4 lb · 2 sabores');
  });

  it('hides the flavor count when the product has one variant', () => {
    const p = makeProduct({ size: '300 g', variantKind: 'flavor' });
    expect(cardMeta(p, makeWords())).toBe('300 g');
  });

  it('shows the option count for an option product', () => {
    const p = makeProduct({
      size: '900 g',
      variantKind: 'option',
      variants: [variant(1), variant(2), variant(3), variant(4)],
    });
    expect(cardMeta(p, makeWords())).toBe('900 g · 4 opciones');
  });

  it('hides the option count when the product has one variant', () => {
    const p = makeProduct({ variantKind: 'option' });
    expect(cardMeta(p, makeWords())).toBe('');
  });

  it('shows the flavor count from two variants on', () => {
    const two = makeProduct({
      variantKind: 'flavor',
      variants: [variant(1), variant(2)],
    });
    expect(cardMeta(two, makeWords())).toBe('2 sabores');
  });

  it('shows only the count when the size is missing', () => {
    const p = makeProduct({
      variantKind: 'flavor',
      variants: [variant(1), variant(2), variant(3)],
    });
    expect(cardMeta(p, makeWords())).toBe('3 sabores');
  });

  it('shows no count for a product with variants but no variant kind', () => {
    const p = makeProduct({ size: '1 lb', variants: [variant(1), variant(2)] });
    expect(cardMeta(p, makeWords())).toBe('1 lb');
  });

  it('shows no count for a choice kind when the product has no variants', () => {
    const p = makeProduct({
      size: '1 lb',
      variantKind: 'option',
      variants: [],
    });
    expect(cardMeta(p, makeWords())).toBe('1 lb');
  });

  it('returns an empty line when there is nothing to show', () => {
    expect(cardMeta(makeProduct(), makeWords())).toBe('');
  });

  it('names the first items of a combo, joined, and counts the rest', () => {
    const four = makeProduct({
      isCombo: true,
      includes: ['Chupapanza', 'Seven-Lax', 'Bloom', 'Fibra'],
    });
    const three = makeProduct({
      isCombo: true,
      includes: ['Chupapanza', 'Seven-Lax', 'Bloom'],
    });
    const one = makeProduct({ isCombo: true, includes: ['A'] });
    expect(cardMeta(four, makeWords())).toBe(
      'Chupapanza · Seven-Lax · Bloom +1',
    );
    expect(cardMeta(three, makeWords())).toBe('Chupapanza · Seven-Lax · Bloom');
    expect(cardMeta(one, makeWords())).toBe('A');
  });

  it('puts the size before the contents of a combo', () => {
    const p = makeProduct({
      size: '2 kg',
      isCombo: true,
      includes: ['A', 'B'],
    });
    expect(cardMeta(p, makeWords())).toBe('2 kg · A · B');
  });

  it('lists the first three items of a combo and the number of the rest', () => {
    expect(comboContents(['A', 'B', 'C', 'D', 'E'], '+{n}')).toBe(
      'A · B · C +2',
    );
    expect(comboContents(['A', 'B', 'C'], '+{n}')).toBe('A · B · C');
    expect(comboContents(['A', 'B', 'C', 'D'], '+{n}')).toBe('A · B · C +1');
    expect(comboContents([], '+{n}')).toBe('');
  });

  it('shows nothing for a combo with no contents, and ignores its choice kind', () => {
    const empty = makeProduct({ isCombo: true, includes: [] });
    const withKind = makeProduct({
      isCombo: true,
      includes: [],
      variantKind: 'flavor',
      variants: [variant(1), variant(2)],
    });
    expect(cardMeta(empty, makeWords())).toBe('');
    expect(cardMeta(withKind, makeWords())).toBe('');
  });
});

describe('cardBadges', () => {
  const threshold = 30;

  it('shows no badge for a plain available product', () => {
    expect(cardBadges(makeProduct(), threshold)).toEqual([]);
  });

  it('shows the combo badge for a combo', () => {
    expect(cardBadges(makeProduct({ isCombo: true }), threshold)).toEqual([
      'combo',
    ]);
  });

  it('shows the offer badge for a promo or for a compare-at price', () => {
    expect(cardBadges(makeProduct({ promo: '3 x $50.00' }), threshold)).toEqual(
      ['oferta'],
    );
    expect(
      cardBadges(makeProduct({ compareAtPrice: money(20) }), threshold),
    ).toEqual(['oferta']);
  });

  it('shows the free shipping badge at exactly the threshold', () => {
    expect(cardBadges(makeProduct({ price: money(30) }), 30)).toEqual([
      'envio',
    ]);
  });

  it('shows the free shipping badge on every product only when the threshold is 0, never when unset', () => {
    expect(cardBadges(makeProduct(), 0)).toEqual(['envio']);
    expect(cardBadges(makeProduct(), undefined)).toEqual([]);
  });

  it('shows no free shipping badge one cent below the threshold', () => {
    expect(cardBadges(makeProduct({ price: money(29.99) }), 30)).toEqual([]);
  });

  it('follows the threshold the store sets, not a fixed amount', () => {
    const p = makeProduct({ price: money(35) });
    expect(cardBadges(p, 30)).toEqual(['envio']);
    expect(cardBadges(p, 40)).toEqual([]);
    expect(cardBadges(makeProduct({ price: money(40) }), 40)).toEqual([
      'envio',
    ]);
    expect(cardBadges(makeProduct({ price: money(39.99) }), 40)).toEqual([]);
  });

  it('judges a "Desde" product by its lowest price, not by its highest', () => {
    const below = makeProduct({
      price: money(29.99),
      variants: [
        variant(1, { price: money(29.99) }),
        variant(2, { price: money(45) }),
      ],
    });
    const at = makeProduct({
      price: money(30),
      variants: [
        variant(1, { price: money(30) }),
        variant(2, { price: money(45) }),
      ],
    });
    expect(cardBadges(below, threshold)).toEqual([]);
    expect(cardBadges(at, threshold)).toEqual(['envio']);
  });

  it('shows sold out when no variant is available, and not when one is', () => {
    const soldOut = makeProduct({
      variants: [
        variant(1, { available: false }),
        variant(2, { available: false }),
      ],
    });
    const partly = makeProduct({
      variants: [variant(1, { available: false }), variant(2)],
    });
    expect(cardBadges(soldOut, threshold)).toEqual(['agotado']);
    expect(cardBadges(partly, threshold)).toEqual([]);
  });

  it('stacks the badges in the order combo, offer, free shipping, sold out', () => {
    const p = makeProduct({
      isCombo: true,
      promo: '2 x $20.00',
      price: money(30),
      variants: [variant(1, { available: false })],
    });
    expect(cardBadges(p, threshold)).toEqual([
      'combo',
      'oferta',
      'envio',
      'agotado',
    ]);
  });

  it('stacks the free shipping badge after the offer and before sold out', () => {
    const p = makeProduct({
      promo: '2 x $20.00',
      price: money(45),
      variants: [variant(1, { available: false })],
    });
    expect(cardBadges(p, threshold)).toEqual(['oferta', 'envio', 'agotado']);
  });
});

describe('hasChoices', () => {
  it.each([
    [0, false],
    [1, false],
    [2, true],
    [5, true],
  ])('is %s variant(s) -> %s', (count, expected) => {
    const variants = Array.from({ length: count }, (_, i) => variant(i + 1));
    expect(hasChoices(makeProduct({ variants }))).toBe(expected);
  });
});
