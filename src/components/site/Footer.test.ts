import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatPhoneDisplay } from '../../lib/checkout/whatsapp';
import Footer from './Footer.astro';

const state = vi.hoisted(() => ({
  hours: 'Martes a sábado, 10:00 a 18:30' as string | undefined,
  faqHidden: false,
  mapHidden: false,
  healthDisclaimer: 'Aviso' as string | undefined,
  address: 'Calle Uno y Calle Dos' as string | undefined,
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1' as string | undefined,
  tiktok: { handle: '@tt', url: 'https://www.tiktok.com/@tt' } as
    | { handle: string; url: string }
    | undefined,
  instagram: { handle: '@ig', url: 'https://www.instagram.com/ig/' } as
    | { handle: string; url: string }
    | undefined,
  questions: [{ anchor: 'faq-pagos' }, { anchor: 'faq-envios' }] as {
    anchor?: string;
  }[],
}));

vi.mock('../../lib/commerce', () => ({
  commerce: { listCollections: async () => [], listProducts: async () => [] },
}));

// The home page's questions: the footer opens the payment and shipping ones by their anchors.
vi.mock('../../lib/pages', () => ({
  getPage: async () => ({
    sections: [
      { type: 'hero', hidden: false },
      {
        type: 'faq',
        hidden: state.faqHidden,
        items: state.questions,
      },
      { type: 'map', hidden: state.mapHidden },
    ],
  }),
}));

vi.mock('../../lib/settings', () => ({
  getStore: async () => ({
    phone: '593988888888',
    city: 'Quito, Ecuador',
    address: state.address,
    hours: state.hours,
    healthDisclaimer: state.healthDisclaimer,
    mapEmbedUrl: state.mapEmbedUrl,
    tiktok: state.tiktok,
    instagram: state.instagram,
  }),
  getWhatsApp: async () => ({
    phone: '593999999999',
    greetingTemplate: 'Hola',
  }),
  getSettings: async (kind: string) =>
    kind === 'footer'
      ? {
          tagline: 'Lema',
          whatsappButton: 'Pedir',
          shopTitle: 'Tienda',
          shopAllLabel: 'Ver todo',
          helpTitle: 'Ayuda',
          help: [
            { label: 'Preguntas', href: '/#preguntas' },
            { label: 'Pagos', href: '/#faq-pagos' },
            { label: 'Envíos', href: '/#faq-envios' },
            { label: 'Nosotros', href: '/nosotros/' },
          ],
          contactTitle: 'Contacto',
          whatsappLabel: 'WhatsApp',
          instagramLabel: 'Instagram',
          tiktokLabel: 'TikTok',
          legalLine: '© {year} {store}',
        }
      : { name: 'Marca', newTabHint: '(abre pestaña)' },
  getStoreValues: async () => ({
    store: 'Marca',
    city: 'Quito, Ecuador',
    threshold: '$30',
    surcharge: '6',
  }),
  fillStore: (text: string) => text,
}));

beforeEach(() => {
  state.hours = 'Martes a sábado, 10:00 a 18:30';
  state.faqHidden = false;
  state.mapHidden = false;
  state.healthDisclaimer = 'Aviso';
  state.address = 'Calle Uno y Calle Dos';
  state.mapEmbedUrl = 'https://www.google.com/maps/embed?pb=1';
  state.tiktok = { handle: '@tt', url: 'https://www.tiktok.com/@tt' };
  state.instagram = { handle: '@ig', url: 'https://www.instagram.com/ig/' };
  state.questions = [{ anchor: 'faq-pagos' }, { anchor: 'faq-envios' }];
});

const render = async (): Promise<string> =>
  (await AstroContainer.create()).renderToString(Footer);

describe('the footer contact column', () => {
  it("names the store's number in a link that goes to the number of the build", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Footer);
    expect(html).toContain(formatPhoneDisplay('593988888888'));
    expect(html).not.toContain(formatPhoneDisplay('593999999999'));
    expect(html).toContain('href="https://wa.me/593999999999?text=Hola"');
  });

  it('shows the opening hours of the store settings, with the time range kept together', async () => {
    expect(await render()).toContain(
      '<li>Martes a sábado, 10:00\u00a0a\u00a018:30</li>',
    );
  });

  it('follows the settings when the hours change', async () => {
    state.hours = 'Todos los días, 8:00 a 20:00';
    expect(await render()).toContain(
      '<li>Todos los días, 8:00\u00a0a\u00a020:00</li>',
    );
    expect(await render()).not.toContain('Martes a sábado');
  });

  it('puts the hours after the address and before the social links', async () => {
    state.hours = 'Lunes a viernes, 9:00 a 17:00';
    const html = await render();
    const at = (text: string) => html.indexOf(text);
    expect(at('Calle Uno y Calle Dos')).toBeLessThan(at('Lunes a viernes'));
    expect(at('Lunes a viernes')).toBeLessThan(at('Instagram: @ig'));
  });
});

describe('the footer contact column without some details', () => {
  it('leaves out the address, the hours and the social links the store does not have', async () => {
    state.address = undefined;
    state.hours = undefined;
    state.tiktok = undefined;
    state.instagram = undefined;
    const html = await render();
    expect(html).not.toContain('Calle Uno');
    expect(html).not.toContain('Martes');
    expect(html).not.toContain('TikTok:');
    expect(html).not.toContain('Instagram:');
    expect(html).toContain('<li>Quito, Ecuador</li>');
    expect(html).toContain('WhatsApp: ');
  });

  it('treats an empty address, hours and handle as not set', async () => {
    state.address = '';
    state.hours = '';
    state.instagram = { handle: '', url: '' };
    const html = await render();
    expect(html).not.toContain('Instagram:');
    expect(html).not.toMatch(/<li>\s*<\/li>/);
    expect(html).not.toMatch(/<li>\s*<a[^>]*><\/a>\s*<\/li>/);
  });

  it('links the address to the store directions in a new tab when the store has no map to show', async () => {
    state.mapEmbedUrl = undefined;
    const html = await render();
    expect(html).not.toContain('href="/contacto/#mapa"');
    expect(html).toMatch(
      /<a href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=[^"]+" target="_blank" rel="noopener" data-press="dim"[^>]*>Calle Uno y Calle Dos<span class="sr-only"> \(abre pestaña\)<\/span><\/a>/,
    );
  });

  it('links the address to the store directions when the contact page hides its map', async () => {
    state.mapHidden = true;
    const html = await render();
    expect(html).not.toContain('href="/contacto/#mapa"');
    expect(html).toContain('href="https://www.google.com/maps/search/');
  });

  it('links the address to the map on the contact page when the store has one', async () => {
    expect(await render()).toContain(
      '<a href="/contacto/#mapa" data-press="dim"',
    );
  });
});

describe('the footer help links', () => {
  it('opens the payment and shipping questions on the home page', async () => {
    const html = await render();
    expect(html).toContain('href="/#faq-pagos"');
    expect(html).toContain('href="/#faq-envios"');
  });

  it('keeps the questions section when the questions are hidden', async () => {
    state.faqHidden = true;
    const html = await render();
    expect(html).not.toContain('href="/#faq-pagos"');
    expect(html).toContain('href="/#preguntas"');
  });

  it('sends the payment link to the questions when its question has no anchor', async () => {
    state.questions = [{}, { anchor: 'faq-envios' }];
    const html = await render();
    expect(html).not.toContain('href="/#faq-pagos"');
    expect(html).toContain('href="/#faq-envios"');
    // The Preguntas link and the payment link both go to the questions section.
    expect(html.split('href="/#preguntas"')).toHaveLength(3);
  });
});

describe('the footer health notice', () => {
  it('closes the legal line', async () => {
    expect(await render()).toContain('<span>Aviso</span>');
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('shows nothing when it is %s', async (_, healthDisclaimer) => {
    state.healthDisclaimer = healthDisclaimer;
    const html = await render();
    expect(html).not.toContain('Aviso');
    expect(html).not.toMatch(/<span[^>]*><\/span>/);
  });
});
