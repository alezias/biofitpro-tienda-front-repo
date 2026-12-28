/**
 * Stops the build when a text names {threshold} or {surcharge} and the store has not set that value:
 * the page would print the braces, or a promise the store does not make. The page and settings readers
 * call it, so a CMS preview shows the same message.
 */
import { message } from '../content-messages';
import type { Settings } from './schema';

type Amounts = Pick<
  Settings<'store'>,
  'freeShippingThreshold' | 'cardSurchargePct'
>;

/** The placeholders that need a value of the store settings, and the form label of the field that holds it. */
const NEEDED = [
  {
    token: '{threshold}',
    field: 'freeShippingThreshold',
    label: 'Envío gratis desde',
  },
  {
    token: '{surcharge}',
    field: 'cardSurchargePct',
    label: 'Recargo con tarjeta (%)',
  },
] as const;

/**
 * The texts the site draws only when the store has the value, so they may keep naming it: the
 * free-shipping badges, the empty cart's free-shipping line and the message's free-shipping note.
 */
const DRAWN_ONLY_WHEN_SET: ReadonlySet<string> = new Set([
  'src/content/pages/collection.yaml freeShippingBadge',
  'src/content/pages/product.yaml freeShippingBadge',
  'src/content/settings/cart.yaml emptyLine2',
  'src/content/settings/whatsapp.yaml shippingFreeNote',
]);

/** Every text in the data with its field path, such as "sections.2.items.0.answer". */
function texts(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    texts(child, path === '' ? key : `${path}.${key}`),
  );
}

/**
 * One message for the file, or nothing: all its texts that name an unset value, in Spanish and then in
 * English. Short on purpose, since the CMS cuts a long message and the reader that throws does not know
 * the editor's language.
 */
export function unsetValueProblem(
  file: string,
  data: unknown,
  store: Amounts,
): string | undefined {
  const open = texts(data, '').filter(
    ([field]) => !DRAWN_ONLY_WHEN_SET.has(`${file} ${field}`),
  );
  const unset = NEEDED.flatMap(({ token, field, label }) => {
    const fields = open
      .filter(([, text]) => text.includes(token))
      .map(([path]) => `"${path}"`)
      .join(', ');
    return store[field] === undefined && fields
      ? [{ token, setting: label, fields }]
      : [];
  });
  if (unset.length === 0) return undefined;
  const name = file.replace('src/content/', '').replace('.yaml', '');
  const inLanguage = (language: 'es' | 'en') =>
    `${name}: ${unset.map((values) => message('unsetStoreValue', language, values)).join(' ')}`;
  return `${inLanguage('es')} / ${inLanguage('en')}`;
}

/**
 * Throws with the problem of the file. `readStore` gives the store settings, and is called only for a
 * file that names one of their values; a store file it cannot give is reported by its own reader.
 */
export async function assertStoreValuesSet(
  file: string,
  data: unknown,
  readStore: () => Promise<Amounts | undefined>,
): Promise<void> {
  const named = texts(data, '').some(([, text]) =>
    NEEDED.some((needed) => text.includes(needed.token)),
  );
  if (!named) return;
  const store = await readStore();
  if (!store) return;
  const problem = unsetValueProblem(file, data, store);
  if (problem) throw new Error(problem);
}
