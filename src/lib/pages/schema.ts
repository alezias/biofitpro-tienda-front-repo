/**
 * Schema of the `pages` collection: one YAML file per page in src/content/pages/, all in
 * one collection whose schema is a discriminated union on `template` (see src/content.config.ts).
 * `template` names the page a file is the copy of, so each file gets that page's typed form
 * in a CMS. By convention the file name equals its `template`.
 *
 * Each page's fields are in ./schemas/<page>.ts; the shapes they share are in ./shared.ts.
 * Fields ending in `Html` are injected with set:html (they contain links/markup).
 * Strings with `{n}` or `{title}` are templates filled in by the page (see ./index.ts).
 */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language, labeler } from '../content-text';
import { aboutSchema } from './schemas/about';
import { collectionSchema } from './schemas/collection';
import { contactsSchema } from './schemas/contacts';
import { homeSchema } from './schemas/home';
import { infoPageSchema } from './schemas/info';
import { notFoundSchema } from './schemas/not-found';
import { productSchema } from './schemas/product';
import { searchSchema } from './schemas/search';
import type { CatalogRefs } from './schemas/sections';
import type { ImageFactory } from './shared';

const template = <N extends string>(name: N, language: Language) =>
  labeler(language)(z.literal(name), {
    es: [
      'Tipo de página',
      'Página de la que este archivo es el texto. Se fija al crear el archivo; no lo cambies.',
    ],
    en: 'Which page this file is the copy of. Set when the file is created; do not change it.',
  });

/** Every page's schema. Keys are the file names in src/content/pages/ (and the names getPage() takes). */
export function pageSchemas(
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
  refs?: CatalogRefs,
) {
  return {
    home: homeSchema(image, language, refs),
    collection: collectionSchema(language),
    product: productSchema(language),
    about: aboutSchema(image, language, refs),
    contacts: contactsSchema(image, language, refs),
    search: searchSchema(language),
    'not-found': notFoundSchema(language),
    info: infoPageSchema(language),
  };
}

/** The `pages` collection's schema: one branch per page, picked by `template`. */
export function pagesSchema(
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
  refs?: CatalogRefs,
) {
  const p = pageSchemas(image, language, refs);
  return z.discriminatedUnion('template', [
    p.home.extend({ template: template('home', language) }),
    p.collection.extend({ template: template('collection', language) }),
    p.product.extend({ template: template('product', language) }),
    p.about.extend({ template: template('about', language) }),
    p.contacts.extend({ template: template('contacts', language) }),
    p.search.extend({ template: template('search', language) }),
    p['not-found'].extend({ template: template('not-found', language) }),
    p.info.extend({ template: template('info', language) }),
  ]);
}
