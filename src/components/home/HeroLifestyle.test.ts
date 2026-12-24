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
  whatsappButtonLabel: 'Consultar por WhatsApp',
  whatsappButtonShortLabel: 'Consultar',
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

describe('HeroLifestyle photo', () => {
  it('is drawn together with the page, so the dark ground does not show first', async () => {
    const img = (await render()).match(/<img\b[^>]*>/)?.[0] ?? '';
    expect(img).toContain('decoding="sync"');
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
    expect(heading).toContain('max-md:[&amp;_p:last-child]:text-body');
    expect(heading).toContain('max-md:[&amp;_p:last-child]:leading-[22px]');
  });
});

async function renderChips(chips: string[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(HeroLifestyle, {
    props: { copy: { ...COPY, chips }, product: undefined, packshots: [] },
  });
}

/** The class names of the first list (`ul`) in the markup. */
function listClasses(html: string): string[] {
  return (html.match(/<ul\b[^>]*class="([^"]*)"/)?.[1] ?? '').split(/\s+/);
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
  it('does not show the line of chips on phones, and shows it from md', async () => {
    const list = listClasses(await renderChips(['Envío gratis desde $30']));
    expect(list).toContain('max-md:hidden');
    expect(list).toContain('flex');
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
      'text-note',
      'font-semibold',
      'text-on-inverse',
    ]);
  });

  it('keeps the text of each chip in order', async () => {
    const items = chipItems(
      await renderChips(['Envío gratis desde $30', 'Marcas reconocidas']),
    );
    expect(
      items.map((item) => item.body.replace(/<svg[\s\S]*?<\/svg>/, '').trim()),
    ).toEqual(['Envío gratis desde $30', 'Marcas reconocidas']);
  });
});

describe('HeroLifestyle WhatsApp button', () => {
  it('shows the short label on phones, with the full label as its name', async () => {
    const html = await render();
    expect(html).toContain('aria-label="Consultar por WhatsApp"');
    expect(html).toContain('<span class="md:hidden">Consultar</span>');
    expect(html).toContain(
      '<span class="max-md:hidden">Consultar por WhatsApp</span>',
    );
  });

  it('shows the full label on phones when the short one is missing', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(HeroLifestyle, {
      props: {
        copy: { ...COPY, whatsappButtonShortLabel: undefined },
        product: undefined,
        packshots: [],
      },
    });
    expect(html).toContain(
      '<span class="md:hidden">Consultar por WhatsApp</span>',
    );
  });
});

describe('HeroLifestyle contrast from md', () => {
  it('brightens the lead and deepens the shade behind the text', async () => {
    const html = await render();
    expect(classesWith(html, 'max-w-[560px]')).toContain(
      'md:[&amp;_p:last-child]:text-on-inverse',
    );
    expect(classesWith(html, 'via-surface-inverse/90')).toContain(
      'to-surface-inverse/30',
    );
  });
});
