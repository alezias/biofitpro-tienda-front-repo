import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatPhoneDisplay } from '../../lib/checkout/whatsapp';
import ContactCards from './ContactCards.astro';

/** The store the mocked settings return: a test takes a detail out of it, or puts a map on it. */
let mockStore: Record<string, unknown> = {
  phone: '593999999999',
  address: 'Calle 1',
  city: 'Quito',
  hours: 'Lunes a viernes, 9:00 a 17:00',
  tiktok: { handle: '@t', url: 'https://www.tiktok.com/@t' },
  instagram: { handle: '@i', url: 'https://www.instagram.com/i/' },
};

vi.mock('../../lib/settings', async () => {
  const { fillStore } = await import('../../lib/settings/values');
  return {
    fillStore,
    getStoreValues: async () => ({
      store: 'Otra Tienda',
      city: 'Quito, Ecuador',
      threshold: '$30',
      surcharge: '6',
    }),
    getWhatsApp: async () => ({ phone: '593986424406' }),
    getStore: async () => mockStore,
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

/** The address card's link when the contact page draws its map. */
const MAP_LINK = '/contacto/#mapa';

describe('ContactCards', () => {
  it('opens the WhatsApp card with the prefill and the store name filled in', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactCards, {
      props: { copy: COPY, addressLink: MAP_LINK },
    });
    const text = '¡Hola Otra Tienda! Quiero hacer una consulta.';
    expect(html).toContain(
      `href="https://wa.me/593986424406?text=${encodeURIComponent(text)}"`,
    );
  });

  it('gives the phone card the business phone of the store, not the WhatsApp number', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactCards, {
      props: { copy: COPY, addressLink: MAP_LINK },
    });
    expect(html).toContain('href="tel:+593999999999"');
    expect(html).toContain('aria-label="Teléfono: ');
    expect(html).not.toContain('tel:+593986424406');
    expect(html).toContain(formatPhoneDisplay('593999999999'));
  });

  it("shows the store's order number while the link goes to the number of the build", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactCards, {
      props: { copy: COPY, addressLink: MAP_LINK },
    });
    expect(html).toContain(
      `aria-label="WhatsApp: ${formatPhoneDisplay('593999999999')} (pestaña nueva)"`,
    );
    expect(html).toContain('href="https://wa.me/593986424406?text=');
  });

  describe('on a phone', () => {
    /** The opening tag of the card (the `li`) that holds the given label. */
    const cardOf = (html: string, label: string): string => {
      const item = html
        .split('<li ')
        .find((part) => part.includes(`>${label}</p>`));
      if (!item) throw new Error(`no card with the label ${label}`);
      return item.slice(0, item.indexOf('>'));
    };
    const render = async () =>
      (await AstroContainer.create()).renderToString(ContactCards, {
        props: { copy: COPY, addressLink: MAP_LINK },
      });

    it('keeps the WhatsApp card full width and first', async () => {
      const card = cardOf(await render(), 'WhatsApp');
      expect(card).toContain('max-sm:col-span-2');
      expect(card).toContain('max-sm:order-1');
    });

    it('joins phone, hours and address into one card, in that order, with square joints', async () => {
      const html = await render();
      const phone = cardOf(html, 'Teléfono');
      const hours = cardOf(html, 'Horario');
      const address = cardOf(html, 'Dirección');
      expect(phone).toContain('max-sm:order-2');
      expect(hours).toContain('max-sm:order-3');
      expect(address).toContain('max-sm:order-4');
      expect(phone).toContain('max-sm:rounded-b-none');
      expect(phone).not.toContain('max-sm:border-t-0');
      expect(hours).toContain('max-sm:rounded-none');
      expect(hours).toContain('max-sm:border-t-0');
      expect(address).toContain('max-sm:rounded-t-none');
      expect(address).toContain('max-sm:border-t-0');
      for (const row of [phone, hours, address]) {
        expect(row).toContain('max-sm:col-span-2');
        expect(row).toContain('max-sm:min-h-14');
      }
    });

    it('makes TikTok and Instagram two chips that share a row', async () => {
      const html = await render();
      for (const label of ['TikTok', 'Instagram']) {
        const chip = cardOf(html, label);
        expect(chip).toContain('max-sm:rounded-pill');
        expect(chip).toContain('max-sm:order-5');
        expect(chip).not.toContain('max-sm:col-span-2');
      }
    });

    it('does not move any card in the page order, so a screen reader and the desktop read the same list', async () => {
      const html = await render();
      const at = (label: string) => html.indexOf(`>${label}</p>`);
      const labels = [
        'WhatsApp',
        'Teléfono',
        'Dirección',
        'Horario',
        'TikTok',
        'Instagram',
      ];
      expect(labels.map(at)).toEqual([...labels.map(at)].sort((a, b) => a - b));
      expect(html.match(/<li /g)).toHaveLength(6);
    });

    it('leaves the desktop tiles as they were: no card has a tile-level override outside the phone variant', async () => {
      const html = await render();
      const classes = [...html.matchAll(/<li class="([^"]*)"/g)].map(
        (m) => m[1] ?? '',
      );
      for (const value of classes) {
        const desktop = value
          .split(' ')
          .filter((c) => !c.startsWith('max-sm:'));
        expect(desktop).toContain('rounded-card');
        expect(desktop).toContain('p-5');
        expect(desktop).toContain('flex-col');
      }
    });
  });
});

describe('contact cards a store may not have', () => {
  afterEach(() => {
    mockStore = {
      phone: '593999999999',
      address: 'Calle 1',
      city: 'Quito',
      hours: 'Lunes a viernes, 9:00 a 17:00',
      tiktok: { handle: '@t', url: 'https://www.tiktok.com/@t' },
      instagram: { handle: '@i', url: 'https://www.instagram.com/i/' },
    };
  });

  const render = async () =>
    (await AstroContainer.create()).renderToString(ContactCards, {
      props: { copy: COPY, addressLink: MAP_LINK },
    });
  const cardOf = (html: string, label: string): string => {
    const item = html
      .split('<li ')
      .find((part) => part.includes(`>${label}</p>`));
    if (!item) throw new Error(`no card with the label ${label}`);
    return item.slice(0, item.indexOf('>'));
  };

  it('shows only the WhatsApp and phone cards when the store has no other detail', async () => {
    mockStore = { phone: '593999999999' };
    const html = await render();
    expect(html.match(/<li /g)).toHaveLength(2);
    for (const label of ['Dirección', 'Horario', 'TikTok', 'Instagram']) {
      expect(html).not.toContain(`>${label}</p>`);
    }
  });

  it('leaves out the card of each detail the store does not have, and keeps the others', async () => {
    mockStore = { ...mockStore, address: undefined, tiktok: undefined };
    const html = await render();
    expect(html).not.toContain('>Dirección</p>');
    expect(html).not.toContain('>TikTok</p>');
    expect(html).toContain('>Horario</p>');
    expect(html).toContain('>Instagram</p>');
  });

  it('treats an empty address and hours as not set', async () => {
    mockStore = { ...mockStore, address: '', hours: '' };
    const html = await render();
    expect(html).not.toContain('>Dirección</p>');
    expect(html).not.toContain('>Horario</p>');
  });

  /** The link of the address card, rendered with the given address link. */
  const addressCardWith = async (addressLink: string) => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactCards, {
      props: { copy: COPY, addressLink },
    });
    return html.split('<a ').find((part) => part.includes('>Calle 1</a>'));
  };

  it('links the address to the map of the contact page while the page shows it', async () => {
    expect(await addressCardWith(MAP_LINK)).toContain(`href="${MAP_LINK}"`);
    expect(await addressCardWith(MAP_LINK)).not.toContain('target="_blank"');
  });

  it('links the address to the store directions, in a new tab, when the page shows no map', async () => {
    const directions = 'https://www.google.com/maps/search/?q=calle';
    const tag = await addressCardWith(directions);
    expect(tag).toContain(`href="${directions}"`);
    expect(tag).toContain('target="_blank"');
    expect(tag).toContain('(pestaña nueva)');
  });

  it('links the address to the contact page when the page has no directions to give', async () => {
    const tag = await addressCardWith('/contacto/');
    expect(tag).toContain('href="/contacto/"');
    expect(tag).not.toContain('target="_blank"');
  });

  it('lets the phone card stand alone on a phone, with its full corners', async () => {
    mockStore = { phone: '593999999999' };
    const phone = cardOf(await render(), 'Teléfono');
    expect(phone).toContain('max-sm:col-span-2');
    expect(phone).not.toContain('max-sm:rounded-b-none');
  });

  it('gives the first and the last row of the shared card their square joints, and the middle one none', async () => {
    mockStore = {
      ...mockStore,
      address: 'Calle 1',
      hours: 'Lunes a viernes, 9:00 a 17:00',
    };
    const html = await render();
    expect(cardOf(html, 'Teléfono')).toContain('max-sm:rounded-b-none');
    expect(cardOf(html, 'Horario')).toContain('max-sm:rounded-none');
    expect(cardOf(html, 'Dirección')).toContain('max-sm:rounded-t-none');
    mockStore = { ...mockStore, address: undefined };
    const withHours = await render();
    expect(cardOf(withHours, 'Horario')).toContain('max-sm:rounded-t-none');
    expect(cardOf(withHours, 'Horario')).not.toContain('max-sm:rounded-none');
  });

  it('gives a single chip the full width of the phone row', async () => {
    mockStore = { ...mockStore, instagram: undefined };
    expect(cardOf(await render(), 'TikTok')).toContain('max-sm:col-span-2');
  });
});
