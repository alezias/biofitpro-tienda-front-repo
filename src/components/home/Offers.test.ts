import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import { whatsappTextUrl } from '../../lib/checkout/whatsapp';
import Offers from './Offers.astro';

const state = vi.hoisted(() => ({ phone: '593986424406' }));

vi.mock('../../lib/settings', () => ({
  getWhatsApp: async () => ({
    phone: state.phone,
    offersTemplate: '¡Hola Marca! Quiero recibir ofertas.',
  }),
  getSettings: async () => ({ newTabHint: '(abre pestaña)' }),
}));

const COPY = {
  type: 'offers' as const,
  anchor: 'ofertas',
  eyebrow: 'Ofertas por WhatsApp',
  title: 'Entérate primero',
  lead: 'Combos y descuentos.',
  buttonLabel: 'Quiero recibir ofertas por WhatsApp',
  helper: 'Se abre WhatsApp con el mensaje listo.',
};

const render = async (): Promise<string> =>
  (await AstroContainer.create()).renderToString(Offers, {
    props: { copy: COPY },
  });

describe('the offers section', () => {
  it('is one button that opens WhatsApp with the offers message and asks for no number', async () => {
    const html = await render();
    const href = whatsappTextUrl(
      '593986424406',
      '¡Hola Marca! Quiero recibir ofertas.',
    );
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('Quiero recibir ofertas por WhatsApp');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('<input');
    expect(html).not.toContain('type="tel"');
    expect(html).not.toContain('<script');
  });

  it('shows the note under the button', async () => {
    expect(await render()).toContain('Se abre WhatsApp con el mensaje listo.');
  });

  it('turns the button off, with no link, when there is no store number', async () => {
    state.phone = '';
    const html = await render();
    state.phone = '593986424406';
    expect(html).not.toContain('wa.me');
    expect(html).toMatch(/<button[^>]*disabled/);
  });
});
