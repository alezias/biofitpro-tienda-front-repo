/**
 * Keeps the `pages` and `settings` collections to their fixed set of documents. Both are read by
 * name (getPage, getSettings), so a document outside the set is never shown: it is a mistake, most
 * likely a file a CMS editor created. The check runs when the collection loads, so every build
 * fails on it: `astro build`, `astro dev`, and a CMS's own builds (a publish check, for one). It
 * runs once per load, not once per page.
 *
 * A missing document is reported where it is read (`Missing page copy`, `Missing settings`), not
 * here: a collection may leave out an optional document (`analytics`).
 *
 * The wrapper keeps every property of the loader it wraps, so a tool that reads the loader's
 * options (a CMS reading `glob()`'s pattern and base) still sees them.
 */
import type { Loader, LoaderContext } from 'astro/loaders';

/** The documents of the `pages` collection: the file names of src/content/pages/, without extension. */
export const PAGE_DOCUMENTS = [
  'home',
  'collection',
  'product',
  'about',
  'contacts',
  'search',
  'not-found',
  'info',
] as const;

/** The documents every settings collection needs: the file names of src/content/settings/. */
export const REQUIRED_SETTINGS_DOCUMENTS = [
  'store',
  'whatsapp',
  'site',
  'announcement',
  'header',
  'footer',
  'nav-drawer',
  'cart',
  'product-card',
  'search',
] as const;

/** The settings documents that may be absent: the layer they configure is then off. */
export const OPTIONAL_SETTINGS_DOCUMENTS = ['analytics'] as const;

/** A document of a collection: its id (the file name without extension) and its path for the message. */
export interface DocumentRef {
  id: string;
  file: string;
}

/**
 * The error text when `documents` holds one outside `allowed`, or undefined when all belong. The
 * text is Spanish and English in one message, for editors who read either.
 */
export function checkFixedSet(
  collection: string,
  documents: readonly DocumentRef[],
  allowed: readonly string[],
): string | undefined {
  const known = new Set(allowed);
  const strays = documents.filter((d) => !known.has(d.id));
  if (strays.length === 0) return undefined;
  const files = strays.map((d) => `  ${d.file}`).join('\n');
  const names = [...allowed].sort().join(', ');
  return [
    `Archivo no permitido en la colección "${collection}":`,
    files,
    `Solo existen estos documentos: ${names}. Borre el archivo (o los archivos) de arriba.`,
    '',
    `Not allowed in the "${collection}" collection:`,
    files,
    `Only these documents exist: ${names}. Delete the file(s) above.`,
  ].join('\n');
}

interface Options {
  /** The collection's name, as the message shows it. */
  collection: string;
  /** Folder of the collection's files, relative to the project root, for entries that carry no path. */
  folder: string;
  /** Every document id the collection may hold. */
  allowed: readonly string[];
}

/**
 * A document's path as the message shows it: the collection folder and the entry's file name (the
 * loader may hand over an absolute path), or the id when the entry has no path.
 */
function documentOf(
  options: Options,
  id: string,
  filePath: string | undefined,
): DocumentRef {
  const name = filePath?.replaceAll('\\', '/').split('/').pop() || id;
  return { id, file: `${options.folder}/${name}` };
}

/** Throws the message of checkFixedSet when `documents` holds one outside the set. */
function assertFixedSet(
  options: Options,
  documents: readonly DocumentRef[],
): void {
  const message = checkFixedSet(options.collection, documents, options.allowed);
  if (message) throw new Error(message);
}

/** Checks the entries a loader put in the store, throwing the message of checkFixedSet. */
export function checkStore(
  context: Pick<LoaderContext, 'store'>,
  options: Options,
): void {
  assertFixedSet(
    options,
    context.store.values().map((e) => documentOf(options, e.id, e.filePath)),
  );
}

/**
 * `loader`, checking the collection's documents. Each entry is checked before its data is parsed,
 * so a stray file whose content also fails the schema gets this message and not a schema error. The
 * store is checked again after the load, which covers an entry kept from an earlier build.
 */
export function withFixedSet<L extends Loader>(loader: L, options: Options): L {
  // A CMS that reads the config may stub `glob()` with an object that has no load(): leave it as it is.
  if (typeof loader.load !== 'function') return loader;
  return {
    ...loader,
    async load(context: LoaderContext) {
      await loader.load({
        ...context,
        parseData: (entry) => {
          assertFixedSet(options, [
            documentOf(options, entry.id, entry.filePath),
          ]);
          return context.parseData(entry);
        },
      });
      checkStore(context, options);
    },
  };
}
