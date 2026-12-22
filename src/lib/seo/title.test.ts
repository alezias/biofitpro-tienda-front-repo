import { describe, expect, it } from 'vitest';
import { pageTitle, type TitleSite } from './title';

const SITE: TitleSite = {
  name: 'BioFitPro',
  titleSeparator: '—',
  defaultTitle: '{store} EC — Tienda en línea',
};

const VALUES = {
  store: 'BioFitPro',
  city: 'Quito, Ecuador',
  threshold: '$30',
  surcharge: '6',
};

describe('pageTitle', () => {
  it('puts the page name, the separator and the store name in that order', () => {
    expect(pageTitle('Nosotros', SITE, VALUES)).toBe('Nosotros — BioFitPro');
  });

  it('takes the separator and the store name from the site settings', () => {
    expect(
      pageTitle(
        'Combos',
        { ...SITE, titleSeparator: '|', name: 'Otra' },
        VALUES,
      ),
    ).toBe('Combos | Otra');
  });

  it('gives the site title, filled with the store name, when the page names none', () => {
    expect(pageTitle(undefined, SITE, VALUES)).toBe(
      'BioFitPro EC — Tienda en línea',
    );
  });

  it.each(['', '   '])('treats the empty page name %j as none', (page) => {
    expect(pageTitle(page, SITE, VALUES)).toBe(
      'BioFitPro EC — Tienda en línea',
    );
  });

  it('keeps a page name that has a placeholder-like text as it is', () => {
    expect(pageTitle('Precio {store}', SITE, VALUES)).toBe(
      'Precio {store} — BioFitPro',
    );
  });
});
