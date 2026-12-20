import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Breadcrumb from './Breadcrumb.astro';

const PRODUCT_ROUTE = [
  { label: 'Inicio', href: '/' },
  { label: 'Tienda', href: '/tienda/' },
  { label: 'Proteínas', href: '/tienda/proteinas/' },
  { label: 'Whey Protein' },
];

async function render(props: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Breadcrumb, {
    props: { ariaLabel: 'Ruta de navegación', ...props },
  });
}

/** The `<ol>` blocks of the markup, in order. */
function lists(html: string): string[] {
  return [...html.matchAll(/<ol[\s\S]*?<\/ol>/g)].map((m) => m[0]);
}

/** The text a reader sees: tags removed, whitespace folded. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('Breadcrumb', () => {
  it('draws one nav with the full route and the current page marked', async () => {
    const html = await render({ items: PRODUCT_ROUTE });
    expect(html.match(/<nav /g)).toHaveLength(1);
    expect(html).toContain('aria-label="Ruta de navegación"');
    const [route, ...others] = lists(html);
    expect(others).toEqual([]);
    expect(textOf(route!)).toBe('Inicio / Tienda / Proteínas / Whey Protein');
    expect(route).toContain('aria-current="page"');
    expect(route).not.toContain(' hidden');
  });

  it('adds a phone trail before the route, which hides from md up and below', async () => {
    const html = await render({ items: PRODUCT_ROUTE, phoneTrail: true });
    const [trail, route] = lists(html);
    expect(html.match(/<nav /g)).toHaveLength(1);
    expect(trail).toContain('md:hidden');
    expect(trail).not.toContain('aria-current');
    expect(textOf(trail!)).toBe('Tienda / Proteínas');
    expect(trail!.match(/<a /g)).toHaveLength(2);
    expect(trail).toContain('href="/tienda/"');
    expect(trail).toContain('href="/tienda/proteinas/"');
    expect(route).toContain('hidden md:flex');
    expect(textOf(route!)).toBe('Inicio / Tienda / Proteínas / Whey Protein');
  });

  it('draws one decorative chevron, before the first link only', async () => {
    const html = await render({ items: PRODUCT_ROUTE, phoneTrail: true });
    const [trail] = lists(html);
    expect(trail!.match(/<svg/g)).toHaveLength(1);
    expect(trail!.indexOf('<svg')).toBeLessThan(trail!.indexOf('Tienda'));
    expect(trail).toContain('aria-hidden="true"');
    expect(trail).toContain('rotate-90');
    expect(trail).toContain('width="16"');
  });

  it('shows only Tienda on a category page', async () => {
    const html = await render({
      items: [
        { label: 'Inicio', href: '/' },
        { label: 'Tienda', href: '/tienda/' },
        { label: 'Proteínas' },
      ],
      phoneTrail: true,
    });
    const [trail, route] = lists(html);
    expect(textOf(trail!)).toBe('Tienda');
    expect(trail!.match(/<a /g)).toHaveLength(1);
    expect(textOf(route!)).toBe('Inicio / Tienda / Proteínas');
  });

  it('keeps the plain route when the trail is on but nothing sits between home and the page', async () => {
    const html = await render({
      items: [{ label: 'Inicio', href: '/' }, { label: 'Buscar' }],
      phoneTrail: true,
    });
    const found = lists(html);
    expect(found).toHaveLength(1);
    expect(found[0]).not.toContain(' hidden');
  });

  it('gives the phone links a 44 px tall touch area and keeps Tienda from shrinking', async () => {
    const html = await render({ items: PRODUCT_ROUTE, phoneTrail: true });
    const [trail] = lists(html);
    const links = trail!.match(/<a [^>]*>/g)!;
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toContain('min-h-11');
    const items = trail!.match(/<li [^>]*>/g)!;
    expect(items[0]).toContain('shrink-0');
    expect(items[1]).toContain('min-w-0');
    expect(items[1]).not.toContain('shrink-0');
  });
});
