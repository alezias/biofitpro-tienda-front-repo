import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Footer from './Footer.astro';

const state = vi.hoisted(() => ({
  hours: 'Martes a sábado, 10:00 a 18:30',
  faqHidden: false,
  healthDisclaimer: 'Aviso' as string | undefined,
  questions: [{ anchor: 'faq-pagos' }, { anchor: 'faq-envios' }] as {
    anchor?: string;
  }[],
}));

vi.mock('../../lib/commerce', () => ({
  commerce: { listCollections: async () => [] },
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
    ],
  }),
}));

vi.mock('../../lib/settings', () => ({
  getStore: async () => ({
    city: 'Quito, Ecuador',
    address: 'Calle Uno y Calle Dos',
    hours: state.hours,
    healthDisclaimer: state.healthDisclaimer,
    tiktok: { handle: '@tt', url: 'https://www.tiktok.com/@tt' },
    instagram: { handle: '@ig', url: 'https://www.instagram.com/ig/' },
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
          help: {
            faq: 'Preguntas',
            payment: 'Pagos',
            shipping: 'Envíos',
            about: 'Nosotros',
          },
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
  state.healthDisclaimer = 'Aviso';
  state.questions = [{ anchor: 'faq-pagos' }, { anchor: 'faq-envios' }];
});

const render = async (): Promise<string> =>
  (await AstroContainer.create()).renderToString(Footer);

describe('the footer contact column', () => {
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

  it.each([
    ['empty', ''],
    ['missing', undefined],
  ])(
    'sends the payment link to the questions when its question has a %s anchor',
    async (_, anchor) => {
      state.questions = [{ anchor }, { anchor: 'faq-envios' }];
      const html = await render();
      expect(html).not.toContain('href="/#faq-pagos"');
      expect(html).toContain('href="/#faq-envios"');
      // The Preguntas link and the payment link both go to the questions section.
      expect(html.split('href="/#preguntas"')).toHaveLength(3);
    },
  );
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
