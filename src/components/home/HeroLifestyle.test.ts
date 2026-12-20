import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import HeroLifestyle from './HeroLifestyle.astro';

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
  chips: [],
  image: {
    src: { src: '/hero.jpg', width: 1280, height: 720, format: 'jpg' },
    alt: 'Foto',
  },
};

async function render(): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(HeroLifestyle, {
    props: { copy: COPY, product: undefined, packshots: [] },
  });
}

/** The class names of the first element whose class attribute includes `marker`. */
function classesWith(html: string, marker: string): string[] {
  const tag = [...html.matchAll(/<div\b[^>]*>/g)]
    .map((m) => m[0])
    .find((t) => t.includes(marker));
  if (!tag) throw new Error(`no div with ${marker}`);
  return (tag.match(/class="([^"]*)"/)?.[1] ?? '').split(/\s+/);
}

describe('HeroLifestyle phone band', () => {
  it('runs the fade 3px past the photo band, with the stops at the band size', async () => {
    const html = await render();
    const overlay = classesWith(html, 'from-transparent');
    expect(overlay).toContain('h-[calc(var(--hero-band)+3px)]');
    expect(overlay).toContain('from-[calc(var(--hero-band)*0.7)]');
    expect(overlay).toContain('to-[length:var(--hero-band)]');
    expect(overlay).toContain('to-surface-inverse');
    expect(overlay).toContain('md:hidden');
  });

  it('keeps the photo band at the band height on phones and full size from md', async () => {
    const html = await render();
    const band = classesWith(html, 'h-[var(--hero-band)] overflow-hidden');
    expect(band).toContain('h-[var(--hero-band)]');
    expect(band).toContain('md:inset-0');
    expect(band).toContain('md:h-auto');
    expect(band).not.toContain('bg-surface-inverse');
  });
});
