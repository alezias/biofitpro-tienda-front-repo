import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import Faq from './Faq.astro';

const PHONE = '593986424406';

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
  anchor: 'faq',
  eyebrow: 'Dudas',
  title: 'Preguntas',
  lead: 'Escríbenos a {store}.',
  askLabel: 'Preguntar',
  askMessage: '¡Hola {store}! Tengo una pregunta.',
  items: [
    {
      anchor: 'faq-envios',
      question: '¿Envían?',
      answer: '{store} envía desde {threshold}.',
    },
  ],
};

async function render(copy: object = COPY): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Faq, { props: { copy } });
}

describe('Faq', () => {
  it('opens WhatsApp with the question message and the store name filled in', async () => {
    const html = await render();
    const expected = `https://wa.me/${PHONE}?text=${encodeURIComponent('¡Hola Otra Tienda! Tengo una pregunta.')}`;
    expect(html).toContain(`href="${expected}"`);
  });

  it('fills the store name and the threshold in the lead and the answers', async () => {
    const html = await render();
    expect(html).toContain('Escríbenos a Otra Tienda.');
    expect(html).toContain('Otra Tienda envía desde $30.');
  });

  it('gives each question its anchor as the id of its details, so a link can open it', async () => {
    const html = await render();
    expect(html).toContain(
      '<details id="faq-envios" class="faq-details group scroll-mt-24"',
    );
  });

  it.each([
    ['missing', {}],
    ['empty', { anchor: '' }],
  ])('draws a question whose anchor is %s without an id', async (_, anchor) => {
    const html = await render({
      ...COPY,
      items: [{ question: '¿Envían?', answer: 'Sí.', ...anchor }],
    });
    expect(html.match(/<details[^>]*>/)?.[0]).toBe(
      '<details class="faq-details group scroll-mt-24" open>',
    );
  });
});
