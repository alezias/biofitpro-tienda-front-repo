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
  whatsappButtonLabel: 'Pedir por WhatsApp',
  chips: ['Envío gratis desde $30', 'Marcas reconocidas'],
};

async function render(): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(HeroProducto, {
    props: { copy: COPY, product: undefined, packshots: [] },
  });
}

describe('HeroProducto spacing', () => {
  it('gives back 40 px under itself on phones, so the next section starts 24 px below it', async () => {
    const html = await render();
    const section = html.match(/<section\b[^>]*class="([^"]*)"/)?.[1] ?? '';
    expect(section.split(' ')).toContain('max-md:-mb-10');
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
  it('shows the chips as one line of small text on phones, with a dot after each but the last', async () => {
    const items = chipItems(await render());
    expect(items).toHaveLength(2);
    expect(items[0]?.classes).toContain("max-md:after:content-['·']");
    expect(items[0]?.classes).toContain('max-md:h-auto');
    expect(items[1]?.classes).toContain('max-md:last:after:content-none');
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
      'text-[13px]',
      'font-semibold',
      'text-ink',
    ]);
  });

  it('hides the icons on phones and keeps their text in order', async () => {
    const items = chipItems(await render());
    expect(
      items.map((item) => item.body.match(/<svg class="([^"]*)"/)?.[1]),
    ).toEqual(['shrink-0 max-md:hidden', 'shrink-0 max-md:hidden']);
    expect(
      items.map((item) => item.body.replace(/<svg[\s\S]*?<\/svg>/, '').trim()),
    ).toEqual(['Envío gratis desde $30', 'Marcas reconocidas']);
  });
});
