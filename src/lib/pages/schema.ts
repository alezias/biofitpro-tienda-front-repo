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
import { aboutSchema } from './schemas/about';
import { collectionSchema } from './schemas/collection';
import { contactsSchema } from './schemas/contacts';
import { homeSchema } from './schemas/home';
import { notFoundSchema } from './schemas/not-found';
import { productSchema } from './schemas/product';
import { searchSchema } from './schemas/search';
import type { ImageFactory } from './shared';

const template = <N extends string>(name: N) =>
  z
    .literal(name)
    .describe(
      'Which page this file is the copy of. Set when the file is created; do not change it.',
    );

/** Every page's schema. Keys are the file names in src/content/pages/ (and the names getPage() takes). */
export function pageSchemas(image: ImageFactory) {
  return {
    home: homeSchema(image),
    collection: collectionSchema(),
    product: productSchema(),
    about: aboutSchema(image),
    contacts: contactsSchema(),
    search: searchSchema(),
    'not-found': notFoundSchema(),
  };
}

/** The `pages` collection's schema: one branch per page, picked by `template`. */
export function pagesSchema(image: ImageFactory) {
  const p = pageSchemas(image);
  return z.discriminatedUnion('template', [
    p.home.extend({ template: template('home') }),
    p.collection.extend({ template: template('collection') }),
    p.product.extend({ template: template('product') }),
    p.about.extend({ template: template('about') }),
    p.contacts.extend({ template: template('contacts') }),
    p.search.extend({ template: template('search') }),
    p['not-found'].extend({ template: template('not-found') }),
  ]);
}
