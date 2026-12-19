/**
 * The search results page (/buscar/): src/content/pages/search.yaml. Labels with {n}, {q} or {min}
 * placeholders are filled in by the page script (see src/lib/ui/search-results.ts).
 */
import { z } from 'astro/zod';
import { meta, text } from '../shared';

export const searchSchema = () =>
  z.object({
    meta,
    homeLabel: text(
      'First item of the breadcrumb: the home page, e.g. "Inicio".',
    ),
    breadcrumbLabel: text(
      'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
    ),
    pageLabel: text('Last item of the breadcrumb: this page, e.g. "Buscar".'),
    eyebrow: text('Small label above the heading, e.g. "Búsqueda".'),
    title: text('Main heading, e.g. "Buscar productos".'),
    allLabel: text(
      'Line above the products while there is no search text, and the page shows every product, e.g. "Todos los productos".',
    ),
    resultCount: z
      .object({
        one: text(
          'Line above the results for exactly one result. {n} is the number and {q} the text searched, e.g. "{n} resultado para «{q}»".',
        ),
        many: text(
          'Line above the results for any other number. {n} is the number and {q} the text searched, e.g. "{n} resultados para «{q}»".',
        ),
      })
      .describe('Line above the results, with its singular and plural forms.'),
    shownLabel: text(
      'Part of the line above the results that says how many are on screen, after the count when not every result is shown. {shown} is that number, e.g. "mostrando {shown}".',
    ),
    emptyText: text(
      'Message when no product matches. {q} is the text searched and {link} is where the link to the whole shop goes, e.g. "No encontramos resultados para «{q}». Prueba con otra palabra o mira {link}." Keep {link} once.',
    ),
    emptyLinkLabel: text(
      'Words of the link in the message, which goes to the whole shop, e.g. "toda la tienda".',
    ),
    minCharsHint: text(
      'Line shown instead of the result count while the text searched is too short; the page shows every product. {min} is the fewest letters, e.g. "Escribe al menos {min} letras para buscar."',
    ),
    loadErrorText: text(
      'Line shown instead of the result count when the search could not be loaded in time; the page lists every product, e.g. "No pudimos cargar la búsqueda. Mostramos todos los productos."',
    ),
    relevanceLabel: text(
      'Name of the first sort option while a text is searched: the best match first, e.g. "Relevancia". With no search text the first option keeps the name it has on the Tienda page.',
    ),
  });
