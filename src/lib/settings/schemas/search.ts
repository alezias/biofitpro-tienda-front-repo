/** The `search` settings group: src/content/settings/search.yaml. */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { fieldKit } from '../shared';

export const searchSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, named, kind, string, text, plural } = fieldKit(language);
  return z.object({
    kind: kind('search'),
    openLabel: text(
      {
        es: [
          'Accesible: abrir búsqueda',
          'Nombre del botón del encabezado que abre la búsqueda, para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the header button that opens the search.',
      },
      [],
      TEXT_DEFAULTS.settings.search.openLabel,
    ),
    closeLabel: text(
      {
        es: [
          'Accesible: cerrar búsqueda',
          'Nombre del botón que cierra la búsqueda, para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the button that closes the search.',
      },
      [],
      TEXT_DEFAULTS.settings.search.closeLabel,
    ),
    inputLabel: text(
      {
        es: [
          'Campo de búsqueda',
          'Etiqueta del campo de búsqueda. La leen los lectores de pantalla; puede estar oculta a la vista.',
        ],
        en: 'Label of the search field. Screen readers read it; it may be hidden on screen.',
      },
      [],
      TEXT_DEFAULTS.settings.search.inputLabel,
    ),
    placeholder: text({
      es: [
        'Texto del campo',
        'Texto de ayuda dentro del campo de búsqueda vacío.',
      ],
      en: 'Hint text inside the empty search field.',
    }),
    escHint: text(
      {
        es: [
          'Atajo para cerrar',
          'Pista de la tecla que cierra la búsqueda, en el campo. Ej.: "Esc".',
        ],
        en: 'Key hint on the search field that closes it, e.g. "Esc".',
      },
      [],
      TEXT_DEFAULTS.settings.search.escHint,
    ),
    ariaClear: text(
      {
        es: [
          'Accesible: borrar búsqueda',
          'Nombre del botón que vacía el campo, para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the button that empties the field.',
      },
      [],
      TEXT_DEFAULTS.settings.search.ariaClear,
    ),
    resultsLabel: text(
      {
        es: [
          'Accesible: resultados',
          'Nombre de la lista de resultados para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the list of results.',
      },
      [],
      TEXT_DEFAULTS.settings.search.resultsLabel,
    ),
    popularLabel: text({
      es: [
        'Título: populares',
        'Título de los términos populares, visible mientras el campo está vacío.',
      ],
      en: 'Heading of the popular terms, shown while the field is empty.',
    }),
    categoriesLabel: text({
      es: [
        'Título: categorías',
        'Título de los enlaces a categorías, visible mientras el campo está vacío.',
      ],
      en: 'Heading of the category links, shown while the field is empty.',
    }),
    popular: t(
      z
        .array(named(string().trim().min(1), { es: 'Término', en: 'Term' }))
        .min(0)
        .max(8),
      {
        es: [
          'Términos populares',
          'Términos de búsqueda populares, que se muestran como botones mientras el campo está vacío: de 0 a 8, cada uno un texto no vacío, p. ej. "proteína".',
        ],
        en: 'Popular search terms, shown as buttons while the field is empty: 0 to 8, each a non-empty text, e.g. "proteína".',
      },
    ),
    emptyText: text(
      {
        es: [
          'Sin resultados',
          'Mensaje cuando ningún producto coincide. Conserva {q}: el sitio lo reemplaza por lo que escribió el cliente.',
        ],
        en: 'Message when no product matches. Placeholder: {q}, the text the buyer typed.',
      },
      ['q'],
    ),
    resultCount: plural({
      es: [
        'Conteo de resultados',
        'Conteo de resultados en el título de los resultados. Ej.: "{n} resultados".',
      ],
      en: 'Result count in the heading of the results, e.g. "{n} resultados".',
    }),
    viewAllBaseLabel: text(
      {
        es: [
          'Enlace: ver todos (sin cantidad)',
          'Texto del enlace hacia la lista completa antes de que se conozca la cantidad de resultados. No lleva {n}: el sitio lo reemplaza por el texto con cantidad en cuanto hay resultados.',
        ],
        en: 'Text of the link to the full list before the number of results is known. No placeholder: the site swaps it for the text with the count once there are results.',
      },
      [],
      TEXT_DEFAULTS.settings.search.viewAllBaseLabel,
    ),
    viewAllTopLabel: t(string().trim().min(1).optional(), {
      es: [
        'Enlace: ver todos junto al conteo',
        'Texto del enlace que va junto al conteo de resultados, arriba de la lista, hacia la lista completa. Solo aparece cuando hay más resultados de los que caben en la lista. Vacío: el sitio usa uno general, como "Ver todos los resultados".',
      ],
      en: 'Text of the link beside the result count, at the top of the results, to the full list. Shown only when more results match than the list holds. Empty: the site uses a general one, such as "Ver todos los resultados".',
    }),
    viewAllLabel: text(
      {
        es: [
          'Enlace: ver todos',
          'Enlace bajo los resultados hacia la lista completa. Conserva {n}: el sitio lo reemplaza por la cantidad de resultados.',
        ],
        en: 'Link under the results to the full list. Placeholder: {n}, the number of results.',
      },
      ['n'],
    ),
    minCharsHint: text(
      {
        es: [
          'Pista: escribe más letras',
          'Pista que se muestra mientras hay menos letras que el mínimo. Conserva {min}: el sitio lo reemplaza por el mínimo.',
        ],
        en: 'Hint shown while fewer letters than the minimum are typed. Placeholder: {min}, the minimum.',
      },
      ['min'],
    ),
  });
};
