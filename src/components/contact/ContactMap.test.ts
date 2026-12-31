import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTACT_MAP_ANCHOR, routes } from '../../lib/routes';
import { storeMapEmbedUrl, storeMapUrl } from '../../lib/site/links';
import Footer from '../site/Footer.astro';
import ContactCards from './ContactCards.astro';
import ContactMap from './ContactMap.astro';

const STORE = {
  kind: 'store',
  city: 'Quito, Ecuador',
  phone: '593986424406',
  address: 'Calle Uno y Calle Dos, esquina',
  hours: 'Lunes a viernes, 9:00 a 17:00',
  tiktok: { handle: '@tt', url: 'https://www.tiktok.com/@tt' },
  instagram: { handle: '@ig', url: 'https://www.instagram.com/ig/' },
  linktree: 'https://linktr.ee/x',
  freeShippingThreshold: 30,
  cardSurchargePct: 6,
  healthDisclaimer: 'Aviso',
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1',
};

/** The store the mocked settings return: a test sets a location on it for the map tests that need one. */
let mockStore: Partial<typeof STORE> & {
  location?: { lat?: number; lng?: number };
} = STORE;

const FOOTER = {
  kind: 'footer',
  tagline: 'Lema',
  whatsappButton: 'Pedir',
  shopTitle: 'Tienda',
  shopAllLabel: 'Ver todo',
  helpTitle: 'Ayuda',
  help: [
    { label: 'Preguntas', href: '/#preguntas' },
    { label: 'Pagos', href: '/#faq-pagos' },
    { label: 'Envíos', href: '/#faq-envios' },
    { label: 'Nosotros', href: '/nosotros/' },
  ],
  contactTitle: 'Contacto',
  whatsappLabel: 'WhatsApp',
  instagramLabel: 'Instagram',
  tiktokLabel: 'TikTok',
  legalLine: '© {year} {store}',
};

vi.mock('../../lib/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/settings')>()),
  getStore: async () => mockStore,
  getWhatsApp: async () => ({
    phone: '593999999999',
    greetingTemplate: 'Hola',
  }),
  getSettings: async (kind: string) =>
    kind === 'footer'
      ? FOOTER
      : { kind: 'site', name: 'Marca', newTabHint: '(abre pestaña)' },
  getStoreValues: async () => ({
    store: 'Marca',
    city: 'Quito, Ecuador',
    threshold: '$30',
    surcharge: '6',
  }),
}));

vi.mock('../../lib/commerce', () => ({
  commerce: { listCollections: async () => [], listProducts: async () => [] },
}));

// The footer reads the home page's questions; this file has no home page to read.
vi.mock('../../lib/pages', () => ({
  getPage: async () => ({ sections: [{ type: 'map', hidden: false }] }),
}));

const MAP_COPY = {
  title: 'Mapa',
  fallback: 'Mapa de ubicación',
  directions: 'Cómo llegar',
};

const CARDS_COPY = {
  whatsapp: { label: 'WhatsApp', helper: 'h', prefill: 'Hola' },
  phone: { label: 'Teléfono', helper: 'h' },
  address: { label: 'Dirección' },
  hours: { label: 'Horario', helper: 'h' },
  tiktok: { label: 'TikTok', helper: 'h' },
  instagram: { label: 'Instagram', helper: 'h' },
};

async function render(
  component: Parameters<AstroContainer['renderToString']>[0],
  props: Record<string, unknown> = {},
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(component, { props });
}

/** The map section's props, as shownSections() takes them from the store: the embed and the directions link. */
function mapProps(): {
  src?: string;
  href?: string;
  field: 'location' | 'mapEmbedUrl';
} {
  return {
    field: mockStore.location ? 'location' : 'mapEmbedUrl',
    src: storeMapEmbedUrl(
      mockStore.location as Parameters<typeof storeMapEmbedUrl>[0],
      mockStore.mapEmbedUrl,
    ),
    href: storeMapUrl(
      mockStore.address,
      mockStore.city ?? '',
      mockStore.location as Parameters<typeof storeMapUrl>[2],
    ),
  };
}

/** The opening tag of the first element whose attributes match `attribute`. */
function openingTag(html: string, attribute: RegExp): string {
  const tag = [...html.matchAll(/<[a-z][^>]*>/g)].find((m) =>
    attribute.test(m[0]),
  );
  if (!tag) throw new Error(`no element matches ${attribute}`);
  return tag[0];
}

describe('the map anchor', () => {
  it('is the id of exactly one element, the map section', async () => {
    const html = await render(ContactMap, { copy: MAP_COPY, ...mapProps() });
    expect(
      html.match(new RegExp(`id="${CONTACT_MAP_ANCHOR}"`, 'g')),
    ).toHaveLength(1);
    expect(openingTag(html, /^<section /)).toContain(
      `id="${CONTACT_MAP_ANCHOR}"`,
    );
  });

  it('is on a section that clears the sticky header', async () => {
    const section = openingTag(
      await render(ContactMap, { copy: MAP_COPY, ...mapProps() }),
      /^<section /,
    );
    expect(section).toContain('scroll-mt-24');
  });

  it('is what the footer address and the address card link to', async () => {
    const footer = await render(Footer);
    const cards = await render(ContactCards, {
      copy: CARDS_COPY,
      addressLink: routes.contactMap(),
    });

    const footerLink = openingTag(
      footer,
      new RegExp(`href="${routes.contactMap()}"`),
    );
    expect(footerLink).not.toContain('target=');
    expect(new URL(routes.contactMap(), 'https://x.test').hash).toBe(
      `#${CONTACT_MAP_ANCHOR}`,
    );

    const cardLink = openingTag(cards, /aria-label="Dirección: /);
    expect(cardLink).toContain(`href="${routes.contactMap()}"`);
    expect(cardLink).toContain('data-card-link');
    expect(cardLink).not.toContain('target=');
    expect(cardLink).toContain(`aria-label="Dirección: ${STORE.address}"`);
  });
});

describe('the placeholder text', () => {
  it('fills {city} with the store city line', async () => {
    const html = await render(ContactMap, {
      copy: { ...MAP_COPY, fallback: 'Mapa · {city}' },
      ...mapProps(),
    });
    expect(html).toContain('Mapa · Quito, Ecuador</p>');
  });
});

describe('the spacing', () => {
  it('leaves the space above it to the page column, and keeps its bottom space before the footer', async () => {
    const tag = openingTag(
      await render(ContactMap, { copy: MAP_COPY, ...mapProps() }),
      /^<section /,
    );
    expect(tag.match(/\bpt-[^\s"]+/g)).toBeNull();
    expect(tag.match(/\bpb-[^\s"]+/g)).toEqual(['pb-6']);
  });
});

describe('the map frame', () => {
  it('is 300 px high on a phone and 360 px from sm up', async () => {
    const html = await render(ContactMap, { copy: MAP_COPY, ...mapProps() });
    const frame = openingTag(html, /class="relative h-\[300px\]/);
    expect(frame).toContain('h-[300px]');
    expect(frame).toContain('sm:h-[360px]');
    expect(frame).not.toContain('280px');
  });

  it('loads the embed link of the store settings, lazily', async () => {
    const iframe = openingTag(
      await render(ContactMap, { copy: MAP_COPY, ...mapProps() }),
      /^<iframe /,
    );
    expect(iframe).toContain(`src="${STORE.mapEmbedUrl}"`);
    expect(iframe).toContain('loading="lazy"');
  });
});

describe('the CMS mark of the map', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    mockStore = STORE;
  });

  const frame = async (): Promise<string> =>
    openingTag(
      await render(ContactMap, { copy: MAP_COPY, ...mapProps() }),
      /^<iframe /,
    );

  it('names the location, or the map link of a store without one', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    expect(await frame()).toContain('data-cms="settings/store#mapEmbedUrl"');
    mockStore = { ...STORE, location: { lat: -0.1, lng: -78.5 } };
    expect(await frame()).toContain('data-cms="settings/store#location"');
  });

  it('is not on the live site', async () => {
    vi.stubEnv('CMS_PREVIEW', '');
    expect(await frame()).not.toContain('data-cms');
  });
});

describe('the directions button', () => {
  it('opens the Google Maps search for the address in a new tab, outside the map frame', async () => {
    const html = await render(ContactMap, { copy: MAP_COPY, ...mapProps() });
    const link = openingTag(html, /^<a /);
    expect(link).toContain(
      `href="${(storeMapUrl(STORE.address, STORE.city) ?? '').replaceAll('&', '&amp;')}"`,
    );
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
    expect(html).toContain('Cómo llegar');
    expect(html.indexOf('</iframe>')).toBeLessThan(html.indexOf('Cómo llegar'));
  });

  it('tells screen readers that it opens a new tab, with text that is not drawn', async () => {
    const html = await render(ContactMap, { copy: MAP_COPY, ...mapProps() });
    expect(html).toContain(
      'Cómo llegar<span class="sr-only"> (abre pestaña)</span>',
    );
  });
});

describe('the map location', () => {
  const LOCATION = { lat: -0.123863052834484, lng: -78.50218741618566 };

  afterEach(() => {
    mockStore = STORE;
  });

  it('puts the embed pin on the coordinates when the store has a location', async () => {
    mockStore = { ...STORE, location: LOCATION };
    const iframe = openingTag(
      await render(ContactMap, { copy: MAP_COPY, ...mapProps() }),
      /^<iframe /,
    );
    expect(iframe).toContain(
      `src="https://www.google.com/maps?q=-0.123863052834484,-78.50218741618566&output=embed"`.replaceAll(
        '&',
        '&amp;',
      ),
    );
  });

  it('points the directions button at the coordinates when the store has a location', async () => {
    mockStore = { ...STORE, location: LOCATION };
    const link = openingTag(
      await render(ContactMap, { copy: MAP_COPY, ...mapProps() }),
      /^<a /,
    );
    expect(link).toContain(
      `href="https://www.google.com/maps/dir/?api=1&destination=-0.123863052834484,-78.50218741618566"`.replaceAll(
        '&',
        '&amp;',
      ),
    );
  });
});

describe('the new-tab hint', () => {
  it('is on the footer links that open a tab and not on the ones that stay', async () => {
    const footer = await render(Footer);
    const hint = '<span class="sr-only"> (abre pestaña)</span></a>';
    expect(footer.split(hint)).toHaveLength(4);
    for (const label of ['WhatsApp: ', 'Instagram: @ig', 'TikTok: @tt']) {
      expect(footer).toMatch(
        new RegExp(
          `${label}[^<]*<span class="sr-only"> \\(abre pestaña\\)</span></a>`,
        ),
      );
    }
  });

  it('ends the label of an external contact card and leaves the others as they are', async () => {
    const cards = await render(ContactCards, {
      copy: CARDS_COPY,
      addressLink: routes.contactMap(),
    });
    expect(openingTag(cards, /aria-label="WhatsApp: /)).toMatch(
      /aria-label="WhatsApp: [^"]* \(abre pestaña\)"/,
    );
    expect(openingTag(cards, /aria-label="TikTok: /)).toContain(
      'aria-label="TikTok: @tt (abre pestaña)"',
    );
    expect(openingTag(cards, /aria-label="Instagram: /)).toContain(
      'aria-label="Instagram: @ig (abre pestaña)"',
    );
    expect(openingTag(cards, /aria-label="Dirección: /)).toContain(
      `aria-label="Dirección: ${STORE.address}"`,
    );
    expect(openingTag(cards, /aria-label="Teléfono: /)).not.toContain(
      'abre pestaña',
    );
  });
});

describe('a store with no map', () => {
  afterEach(() => {
    mockStore = STORE;
  });

  it('shows no map section, frame or button when neither a location nor a map link is set', async () => {
    mockStore = { ...STORE, mapEmbedUrl: undefined };
    const html = await render(ContactMap, { copy: MAP_COPY, ...mapProps() });
    expect(html).not.toContain('<section');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('Cómo llegar');
  });

  it('shows the map from its link, with no directions button when there is no address', async () => {
    mockStore = { ...STORE, address: undefined };
    const html = await render(ContactMap, { copy: MAP_COPY, ...mapProps() });
    expect(html).toContain('<iframe ');
    expect(html).toContain('Mapa de ubicación');
    expect(html).not.toContain('Cómo llegar');
  });
});
