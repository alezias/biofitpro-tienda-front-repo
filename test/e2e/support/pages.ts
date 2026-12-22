// The page of every kind the site has, one of each: the list that specs which must hold on every page walk through.
import type { Page } from '@playwright/test';
import { categories, productWithFlavours } from './content';
import { expect } from './fixtures';

export interface Target {
  name: string;
  path: string;
  /** What to wait for once the page has loaded, when it fills in after load. */
  ready?: (page: Page) => Promise<void>;
}

/** One page of every kind: Inicio, Tienda, a category, a product, the search results, Contacto, Nosotros and the 404 page. */
export function pagesToCheck(): Target[] {
  const [category] = categories();
  if (!category) throw new Error('The catalog has no category');
  return [
    { name: 'Inicio', path: '/' },
    { name: 'Tienda', path: '/tienda/' },
    { name: 'a category', path: `/tienda/${category.handle}/` },
    { name: 'a product', path: `/producto/${productWithFlavours().handle}/` },
    {
      name: 'search results',
      path: '/buscar/?q=proteina',
      // The results are hidden until the ranking is ready.
      ready: (page) =>
        expect(page.locator('html')).not.toHaveAttribute('data-search-pending'),
    },
    { name: 'Contacto', path: '/contacto/' },
    { name: 'Nosotros', path: '/nosotros/' },
    { name: 'the 404 page', path: '/no-existe-esta-pagina/' },
  ];
}
