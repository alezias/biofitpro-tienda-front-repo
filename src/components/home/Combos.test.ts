import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../lib/commerce';
import Combos from './Combos.astro';

vi.mock('../../lib/settings', async () => {
  const { fillStore } = await import('../../lib/settings/values');
  return {
    fillStore,
    getStoreValues: async () => ({
      store: 'Otra Tienda',
      threshold: '$30',
      surcharge: '6',
    }),
    getWhatsApp: async () => ({ phone: '593986424406' }),
  };
});

const COPY = {
  anchor: 'combos',
  eyebrow: 'Combos',
  title: 'Arma tu combo',
  lead: 'Texto',
  link: { label: 'Ver todos', href: '/tienda/combos' },
  buttonLabel: 'Pedir',
  orderTemplate: '¡Hola {store}! Quiero pedir el {title} por {price} ({sku}).',
};

const PRODUCT = {
  handle: 'combo-uno',
  title: 'Combo Uno',
  sku: 'BF-001',
  price: { amount: 45, currency: 'USD' },
  images: [],
  includes: [],
} as unknown as Product;

describe('Combos', () => {
  it('opens WhatsApp with the combo order, the store name and the combo filled in', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Combos, {
      props: { copy: COPY, products: [PRODUCT] },
    });
    const text =
      '¡Hola Otra Tienda! Quiero pedir el Combo Uno por $45.00 (BF-001).';
    expect(html).toContain(
      `href="https://wa.me/593986424406?text=${encodeURIComponent(text)}"`,
    );
  });
});
