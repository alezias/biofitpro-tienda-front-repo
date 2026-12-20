import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import ContactCards from './ContactCards.astro';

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
    getStore: async () => ({
      address: 'Calle 1',
      city: 'Quito',
      hours: 'Lunes a viernes, 9:00 a 17:00',
      tiktok: { handle: '@t', url: 'https://www.tiktok.com/@t' },
      instagram: { handle: '@i', url: 'https://www.instagram.com/i/' },
    }),
    getSettings: async () => ({ newTabHint: '(pestaña nueva)' }),
  };
});

const card = (label: string) => ({ label, helper: `${label} ayuda` });

const COPY = {
  whatsapp: {
    ...card('WhatsApp'),
    prefill: '¡Hola {store}! Quiero hacer una consulta.',
  },
  phone: card('Teléfono'),
  address: card('Dirección'),
  hours: card('Horario'),
  tiktok: card('TikTok'),
  instagram: card('Instagram'),
};

describe('ContactCards', () => {
  it('opens the WhatsApp card with the prefill and the store name filled in', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactCards, {
      props: { copy: COPY },
    });
    const text = '¡Hola Otra Tienda! Quiero hacer una consulta.';
    expect(html).toContain(
      `href="https://wa.me/593986424406?text=${encodeURIComponent(text)}"`,
    );
  });
});
