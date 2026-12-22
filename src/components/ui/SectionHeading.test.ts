import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import SectionHeading from './SectionHeading.astro';

// Built from parts so Tailwind's source scan does not find the utility in this file.
const emptyBefore = ['before:content-[', "''", ']'].join('');

async function render(props: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(SectionHeading, { props });
}

/** The opening tag of the first element whose opening tag matches `pattern`. */
function openingTag(html: string, pattern: RegExp): string {
  const tag = [...html.matchAll(/<[a-z][^>]*>/g)]
    .map((m) => m[0])
    .find((t) => pattern.test(t));
  if (!tag) throw new Error(`no element matches ${pattern}`);
  return tag;
}

/** The text a reader sees: every tag removed. */
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

describe('SectionHeading', () => {
  it('shows the number, eyebrow, heading, lead and link as text, in reading order', async () => {
    const html = await render({
      eyebrow: 'Tienda',
      title: 'Un *punto* final',
      lead: 'Texto de apoyo',
      number: '01',
      link: { href: '/tienda/', label: 'Ver todos' },
    });
    expect(textOf(html)).toBe('01TiendaUn punto finalTexto de apoyoVer todos');
  });

  it('draws the phrase between asterisks as an emphasis in the primary color', async () => {
    const html = await render({ eyebrow: 'Tienda', title: 'Un *punto* final' });
    expect(html).toContain(
      '<h2 class="mt-3 font-heading font-medium italic tracking-[-0.01em] text-[30px] leading-9 md:text-h2 md:leading-(--text-h2--line-height) text-ink">Un <em class="not-italic text-primary">punto</em> final</h2>',
    );
  });

  it('omits the number, the lead and the link when they are not given', async () => {
    const html = await render({ eyebrow: 'E', title: 'T' });
    expect(textOf(html)).toBe('ET');
    expect(html).not.toContain('<span');
    expect(html).not.toContain('max-w-[560px]');
    expect(html).not.toContain('<a ');
  });

  it('uses an h2 unless the level is h1', async () => {
    const h2 = await render({ eyebrow: 'E', title: 'T' });
    expect(openingTag(h2, /^<h2/)).toBe(
      '<h2 class="mt-3 font-heading font-medium italic tracking-[-0.01em] text-[30px] leading-9 md:text-h2 md:leading-(--text-h2--line-height) text-ink">',
    );
    const h1 = await render({ eyebrow: 'E', title: 'T', level: 'h1' });
    expect(h1).not.toContain('<h2');
    expect(openingTag(h1, /^<h1/)).toBe(
      '<h1 class="mt-3 font-heading font-medium italic tracking-[-0.01em] text-[34px] leading-10 md:text-h1 md:leading-(--text-h1--line-height) text-ink">',
    );
  });

  it('keeps the shared spacing: 12 px from the eyebrow to the heading, 16 px to the lead', async () => {
    const html = await render({ eyebrow: 'E', title: 'T', lead: 'Texto' });
    expect(openingTag(html, /^<h2/)).toContain(' class="mt-3 ');
    expect(openingTag(html, /^<p class="mt-4/)).toBe(
      '<p class="mt-4 max-w-[560px] text-lg leading-7 text-ink-muted">',
    );
  });

  it('paints the eyebrow and the number in the primary and muted colors on a light band', async () => {
    const html = await render({ eyebrow: 'E', title: 'T', number: '01' });
    expect(openingTag(html, /^<p/)).toBe(
      `<p class="inline-flex items-center gap-2 text-eyebrow font-bold uppercase before:size-2 before:rounded-pill before:bg-lime ${emptyBefore} text-primary">`,
    );
    expect(html).toContain('<span class="text-ink-muted">01</span>');
  });

  it('paints the inverse band in lime, on-inverse and on-inverse-muted', async () => {
    const html = await render({
      eyebrow: 'E',
      title: 'Un *punto* final',
      lead: 'Texto',
      number: '02',
      level: 'h1',
      inverse: true,
    });
    expect(openingTag(html, /^<p/)).toBe(
      `<p class="inline-flex items-center gap-2 text-eyebrow font-bold uppercase before:size-2 before:rounded-pill before:bg-lime ${emptyBefore} text-lime">`,
    );
    expect(html).toContain('<span class="text-on-inverse-muted">02</span>');
    expect(html).toContain(
      'text-on-inverse">Un <em class="not-italic text-lime">punto</em> final</h1>',
    );
    expect(openingTag(html, /^<p class="mt-4/)).toBe(
      '<p class="mt-4 max-w-[560px] text-lg leading-7 text-on-inverse-muted">',
    );
  });

  it('puts the link under the heading by default', async () => {
    const html = await render({
      eyebrow: 'E',
      title: 'T',
      link: { href: '/tienda/', label: 'Ver todos' },
    });
    expect(openingTag(html, /^<div/)).toBe('<div class="flex flex-col">');
    expect(openingTag(html, /^<a/)).toBe(
      '<a class="inline-flex items-center gap-2 py-3 text-[15px] font-bold leading-5 mt-1 -mb-3 self-start text-primary" href="/tienda/">',
    );
  });

  it('puts the link beside the heading, in a wrapping row, when asked', async () => {
    const html = await render({
      eyebrow: 'E',
      title: 'T',
      linkPlacement: 'beside',
      link: { href: '/tienda/', label: 'Ver todos' },
    });
    expect(openingTag(html, /^<div/)).toBe(
      '<div class="flex flex-col flex-row flex-wrap items-end justify-between gap-x-4 gap-y-1">',
    );
    expect(openingTag(html, /^<a/)).toBe(
      '<a class="inline-flex items-center gap-2 py-3 text-[15px] font-bold leading-5 -mb-3 text-primary" href="/tienda/">',
    );
  });

  it('adds the class prop to the outer element', async () => {
    const html = await render({ eyebrow: 'E', title: 'T', class: 'mt-5' });
    expect(openingTag(html, /^<div/)).toBe('<div class="flex flex-col mt-5">');
  });

  it('marks nothing for the scroll reveal unless asked', async () => {
    const html = await render({
      eyebrow: 'E',
      title: 'T',
      lead: 'Texto',
      link: { href: '/tienda/', label: 'Ver todos' },
    });
    expect(html).not.toContain('data-motion-move');
  });

  describe('with reveal', () => {
    const props = {
      eyebrow: 'E',
      title: 'T',
      lead: 'Texto',
      link: { href: '/tienda/', label: 'Ver todos' },
      reveal: true,
    };

    it('unmasks the heading and lets the eyebrow, the lead and the link follow', async () => {
      const html = await render(props);
      expect(openingTag(html, /^<h2/)).toContain(' data-motion-move="rise"');
      expect(openingTag(html, /^<p [^>]*inline-flex/)).toContain(
        ' data-motion-move="follow"',
      );
      expect(openingTag(html, /^<p [^>]*mt-4/)).toContain(
        ' data-motion-move="follow"',
      );
      expect(openingTag(html, /^<a/)).toContain(' data-motion-move="follow"');
      expect(html.match(/data-motion-move="follow"/g)).toHaveLength(3);
    });

    it('draws the dot as its own element that pops, in place of the pseudo-element', async () => {
      const html = await render(props);
      expect(html).toContain(
        '<span aria-hidden="true" data-motion-move="pop" class="size-2 rounded-pill bg-lime"></span>',
      );
      expect(html).not.toContain(emptyBefore);
    });

    it('marks the heading of an h1 too', async () => {
      const html = await render({ ...props, level: 'h1' });
      expect(openingTag(html, /^<h1/)).toContain(' data-motion-move="rise"');
    });
  });
});
