import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import HeroProducto from './HeroProducto.astro';

vi.mock('../../lib/settings', () => ({
  fillStore: (text: string) => text,
  getSettings: async () => ({}),
  getStoreValues: async () => ({}),
  getWhatsApp: async () => ({ phone: '', greetingTemplate: '' }),
}));

const COPY = {
  anchor: 'inicio',
  eyebrow: 'BioFitPro',
  headline: 'Titular',
  lead: 'Texto',
  primaryButton: { label: 'Ver tienda', href: '/tienda' },
  whatsappButtonLabel: 'Consultar por WhatsApp',
  whatsappButtonShortLabel: 'Consultar',
  chips: ['Envío gratis desde $30', 'Marcas reconocidas'],
};

async function render(): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(HeroProducto, {
    props: { copy: COPY, product: undefined, packshots: [] },
  });
}

describe('HeroProducto spacing', () => {
  it('gives back 28 px under itself on phones, so the next section starts 36 px below it', async () => {
    const html = await render();
    const section = html.match(/<section\b[^>]*class="([^"]*)"/)?.[1] ?? '';
    expect(section.split(' ')).toContain('max-md:-mb-7');
  });

  it('keeps the shared heading block, with no copy spacing of its own', async () => {
    const html = await render();
    expect(html).not.toContain('max-md:[&amp;_p:last-child]');
    expect(html).not.toContain('max-md:[&amp;_h1]');
  });
});

/** Each chip's class attribute and inner HTML, in order. */
function chipItems(html: string): { classes: string; body: string }[] {
  return [...html.matchAll(/<li class="([^"]*)">([\s\S]*?)<\/li>/g)].map(
    (m) => ({
      classes: m[1] ?? '',
      body: m[2] ?? '',
    }),
  );
}

describe('HeroProducto chips', () => {
  it('does not show the line of chips on phones, and shows it from md', async () => {
    const html = await render();
    const list = html.match(/<ul\b[^>]*class="([^"]*)"/)?.[1]?.split(' ') ?? [];
    expect(list).toContain('max-md:hidden');
    expect(list).toContain('flex');
  });

  it('shows the short label on phones, with the full label as its name', async () => {
    const html = await render();
    expect(html).toContain('aria-label="Consultar por WhatsApp"');
    expect(html).toContain('<span class="md:hidden">Consultar</span>');
  });

  it('keeps the pills from md up', async () => {
    const [first] = chipItems(await render());
    expect(
      first?.classes.split(' ').filter((c) => !c.startsWith('max-md:')),
    ).toEqual([
      'inline-flex',
      'h-9',
      'items-center',
      'gap-2',
      'rounded-pill',
      'border',
      'border-line',
      'bg-surface-raised',
      'px-3.5',
      'text-note',
      'font-semibold',
      'text-ink',
    ]);
  });

  it('keeps the text of each chip in order', async () => {
    const items = chipItems(await render());
    expect(
      items.map((item) => item.body.replace(/<svg[\s\S]*?<\/svg>/, '').trim()),
    ).toEqual(['Envío gratis desde $30', 'Marcas reconocidas']);
  });
});

describe('HeroProducto with no shown pick', () => {
  it('hides the empty photo column', async () => {
    const column = (await render()).match(
      /<div data-grow class="([^"]*h-\[390px\][^"]*)"/,
    );
    expect(column?.[1]?.split(' ')).toContain('hidden');
  });
});
