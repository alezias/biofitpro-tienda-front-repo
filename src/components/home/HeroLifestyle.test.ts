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

describe('HeroLifestyle spacing', () => {
  it('gives back 28 px under itself on phones, so the next section starts 36 px below it', async () => {
    const html = await render();
    const section = html.match(/<section\b[^>]*class="([^"]*)"/)?.[1] ?? '';
    expect(section.split(' ')).toContain('max-md:-mb-7');
  });

  it('tightens the copy column on phones and leaves its desktop spacing to md', async () => {
    const copy = classesWith(await render(), 'md:justify-center');
    expect(copy).toContain('gap-2');
    expect(copy).toContain('pb-4');
    expect(copy).toContain('md:gap-7');
    expect(copy).toContain('md:p-14');
  });

  it('sets the lead to 15 px on 22 px and the heading block spacing on phones', async () => {
    // The rendered attribute escapes the ampersand of the selector as &amp;.
    const heading = classesWith(await render(), 'max-w-[560px]');
    expect(heading).toContain('max-md:[&amp;_h1]:mt-2');
    expect(heading).toContain('max-md:[&amp;_p:last-child]:mt-3');
    expect(heading).toContain('max-md:[&amp;_p:last-child]:text-[15px]');
    expect(heading).toContain('max-md:[&amp;_p:last-child]:leading-[22px]');
  });
});

async function renderChips(chips: string[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(HeroLifestyle, {
    props: { copy: { ...COPY, chips }, product: undefined, packshots: [] },
  });
}

/** Each chip's class attribute and inner HTML, in order. */
function chipItems(html: string): { classes: string; body: string }[] {
  return [...html.matchAll(/<li class="([^"]*)">([\s\S]*?)<\/li>/g)].map(
    (m) => ({
      classes: m[1] ?? '',
      body: m[2] ?? '',
    }),
  );
}

describe('HeroLifestyle chips', () => {
  it('shows the chips as one line of small text on phones, with a dot after each but the last', async () => {
    const items = chipItems(
      await renderChips(['Envío gratis desde $30', 'Marcas reconocidas']),
    );
    expect(items).toHaveLength(2);
    expect(items[0]?.classes).toContain("max-md:after:content-['·']");
    expect(items[0]?.classes).toContain('max-md:h-auto');
    expect(items[1]?.classes).toContain('max-md:last:after:content-none');
  });

  it('keeps the pills from md up', async () => {
    const [first] = chipItems(await renderChips(['Envío gratis desde $30']));
    expect(
      first?.classes.split(' ').filter((c) => !c.startsWith('max-md:')),
    ).toEqual([
      'inline-flex',
      'h-9',
      'items-center',
      'gap-2',
      'rounded-pill',
      'border',
      'border-on-inverse/25',
      'bg-on-inverse/10',
      'px-3.5',
      'text-[13px]',
      'font-semibold',
      'text-on-inverse',
    ]);
  });

  it('hides the icons on phones and keeps their text in order', async () => {
    const items = chipItems(
      await renderChips(['Envío gratis desde $30', 'Marcas reconocidas']),
    );
    expect(
      items.map((item) => item.body.match(/<svg class="([^"]*)"/)?.[1]),
    ).toEqual(['shrink-0 max-md:hidden', 'shrink-0 max-md:hidden']);
    expect(
      items.map((item) => item.body.replace(/<svg[\s\S]*?<\/svg>/, '').trim()),
    ).toEqual(['Envío gratis desde $30', 'Marcas reconocidas']);
  });
});
