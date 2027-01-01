/**
 * The search results page (/buscar/): src/content/pages/search.yaml. Labels with {n}, {q} or {min}
 * placeholders are filled in by the page script (see src/lib/ui/search-results.ts).
 */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { sharedFields } from '../shared';

export const searchSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, text, meta } = sharedFields(language);
  return z.object({
    meta,
    homeLabel: text({
      es: [
        'Inicio (migas)',
        'Primer elemento de la ruta de navegación: la página de inicio. Ej.: "Inicio".',
      ],
      en: 'First item of the breadcrumb: the home page, e.g. "Inicio".',
    }),
    breadcrumbLabel: text(
      {
        es: [
          'Accesible: ruta',
          'Nombre de la ruta de navegación para lectores de pantalla. Ej.: "Ruta de navegación".',
        ],
        en: 'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
      },
      [],
      TEXT_DEFAULTS.pages.search.breadcrumbLabel,
    ),
    pageLabel: text({
      es: [
        'Buscar (migas)',
        'Último elemento de la ruta de navegación: esta página. Ej.: "Buscar".',
      ],
      en: 'Last item of the breadcrumb: this page, e.g. "Buscar".',
    }),
    eyebrow: text({
      es: [
        'Etiqueta superior',
        'Línea pequeña sobre el título. Ej.: "Búsqueda".',
      ],
      en: 'Small label above the heading, e.g. "Búsqueda".',
    }),
    title: text({
      es: ['Título', 'Título principal de la página. Ej.: "Buscar productos".'],
      en: 'Main heading, e.g. "Buscar productos".',
    }),
    allLabel: text({
      es: [
        'Sin búsqueda',
        'Línea sobre los productos cuando no hay texto buscado y se muestran todos. Ej.: "Todos los productos".',
      ],
      en: 'Line above the products while there is no search text, and the page shows every product, e.g. "Todos los productos".',
    }),
    resultCount: t(
      z.object({
        one: text(
          {
            es: [
              'Uno',
              'Línea sobre los resultados cuando hay exactamente uno. Conserva {n} (la cantidad) y {q} (el texto buscado): la página los rellena. Ej.: "{n} resultado para «{q}»".',
            ],
            en: 'Line above the results for exactly one result. {n} is the number and {q} the text searched, e.g. "{n} resultado para «{q}»".',
          },
          ['n', 'q'],
        ),
        many: text(
          {
            es: [
              'Varios',
              'Línea sobre los resultados para cualquier otra cantidad. Conserva {n} (la cantidad) y {q} (el texto buscado): la página los rellena. Ej.: "{n} resultados para «{q}»".',
            ],
            en: 'Line above the results for any other number. {n} is the number and {q} the text searched, e.g. "{n} resultados para «{q}»".',
          },
          ['n', 'q'],
        ),
      }),
      {
        es: [
          'Conteo de resultados',
          'Línea sobre los resultados, con su forma para uno y para varios.',
        ],
        en: 'Line above the results, with its singular and plural forms.',
      },
    ),
    shownLabel: text(
      {
        es: [
          'Mostrando',
          'Parte de la línea de resultados que dice cuántos se ven, cuando no se muestran todos. Conserva {shown} (esa cantidad): la página la rellena. Ej.: "mostrando {shown}".',
        ],
        en: 'Part of the line above the results that says how many are on screen, after the count when not every result is shown. {shown} is that number, e.g. "mostrando {shown}".',
      },
      ['shown'],
    ),
    emptyText: text(
      {
        es: [
          'Sin resultados',
          'Mensaje cuando ningún producto coincide. Conserva {q} (el texto buscado) y {link} (dónde va el enlace a toda la tienda, una sola vez). Ej.: "No encontramos resultados para «{q}». Prueba con otra palabra o mira {link}."',
        ],
        en: 'Message when no product matches. {q} is the text searched and {link} is where the link to the whole shop goes, e.g. "No encontramos resultados para «{q}». Prueba con otra palabra o mira {link}." Keep {link} once.',
      },
      ['q', 'link'],
    ),
    emptyLinkLabel: text({
      es: [
        'Enlace de sin resultados',
        'Palabras del enlace dentro de ese mensaje, que lleva a toda la tienda. Ej.: "toda la tienda".',
      ],
      en: 'Words of the link in the message, which goes to the whole shop, e.g. "toda la tienda".',
    }),
    minCharsHint: text(
      {
        es: [
          'Pista: escribe más letras',
          'Línea que reemplaza el conteo mientras el texto buscado es muy corto; se muestran todos los productos. Conserva {min} (el mínimo de letras): la página lo rellena. Ej.: "Escribe al menos {min} letras para buscar."',
        ],
        en: 'Line shown instead of the result count while the text searched is too short; the page shows every product. {min} is the fewest letters, e.g. "Escribe al menos {min} letras para buscar."',
      },
      ['min'],
    ),
    loadErrorText: text({
      es: [
        'Error de carga',
        'Línea que reemplaza el conteo cuando la búsqueda no cargó a tiempo; se listan todos los productos. Ej.: "No pudimos cargar la búsqueda. Mostramos todos los productos."',
      ],
      en: 'Line shown instead of the result count when the search could not be loaded in time; the page lists every product, e.g. "No pudimos cargar la búsqueda. Mostramos todos los productos."',
    }),
    relevanceLabel: text({
      es: [
        'Orden: relevancia',
        'Nombre de la primera opción de orden mientras se busca un texto: lo más parecido primero. Ej.: "Relevancia". Sin texto, esa opción conserva el nombre que tiene en la página Tienda.',
      ],
      en: 'Name of the first sort option while a text is searched: the best match first, e.g. "Relevancia". With no search text the first option keeps the name it has on the Tienda page.',
    }),
  });
};
