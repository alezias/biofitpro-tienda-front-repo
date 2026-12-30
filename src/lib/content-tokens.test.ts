import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { STORE_TOKENS, tokenHelp, wrongTokens } from './content-tokens';
import { pagesSchema } from './pages/schema';
import { WHATSAPP_TEMPLATE_PLACEHOLDERS } from './placeholders';
import { settingsSchema, type WhatsAppSettings } from './settings/schema';

describe('wrongTokens', () => {
  it.each([
    ['Envío gratis en {treshold}+', ['{treshold}']],
    ['Envío gratis en { threshold }+', ['{ threshold }']],
    ['Envío gratis en {threshold+', ['{threshold']],
    ['Envío gratis en threshold}+', ['threshold}']],
    ['{{threshold}}', ['{', '}']],
    ['{} y {} {phone}', ['{}', '{phone}']],
  ])('finds what nothing fills in %s', (text, wrong) => {
    expect(wrongTokens(text, ['threshold'])).toEqual(wrong);
  });

  it('passes a text with its token, or without it', () => {
    expect(wrongTokens('Envío gratis en {threshold}+', ['threshold'])).toEqual(
      [],
    );
    expect(wrongTokens('Envío gratis', ['threshold'])).toEqual([]);
  });

  it('passes a token with the CMS mark before or after it', () => {
    expect(
      wrongTokens('xcmsax{threshold}xcmsbx {store} xcmscx', [
        'threshold',
        'store',
      ]),
    ).toEqual([]);
  });
});

// The type is the check: a list under a name that is not a WhatsApp setting does not compile.
const templateKeys: readonly (keyof WhatsAppSettings)[] = Object.keys(
  WHATSAPP_TEMPLATE_PLACEHOLDERS,
) as (keyof typeof WHATSAPP_TEMPLATE_PLACEHOLDERS)[];

describe('WHATSAPP_TEMPLATE_PLACEHOLDERS', () => {
  it('lists WhatsApp settings only', () => {
    expect(templateKeys).toContain('lineTemplate');
  });
});

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));
const readYaml = (path: string): unknown =>
  load(readFileSync(join(CONTENT, path), 'utf8').replace(/\r\n/g, '\n'));

const PAGES = [
  'home',
  'collection',
  'product',
  'about',
  'contacts',
  'search',
  'not-found',
  'info',
];
const SETTINGS = [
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
  'analytics',
];

const pages = pagesSchema(() => z.string(), 'en');
const settings = settingsSchema('en');
const documents: { file: string; schema: z.ZodType }[] = [
  ...PAGES.map((name) => ({ file: `pages/${name}.yaml`, schema: pages })),
  ...SETTINGS.map((name) => ({
    file: `settings/${name}.yaml`,
    schema: settings,
  })),
];

const store = STORE_TOKENS;
const plural = (field: string, tokens: readonly string[]) => ({
  [`${field}.one`]: tokens,
  [`${field}.many`]: tokens,
});
const whatsapp = Object.fromEntries(
  Object.entries(WHATSAPP_TEMPLATE_PLACEHOLDERS).map(([key, list]) => [
    key,
    [...new Set(['store', ...list])],
  ]),
);

/**
 * The fields that take placeholders, by file; every other text takes none. A list is named by `[]`, and
 * a home section by its type.
 */
const TAKES: Record<string, Record<string, readonly string[]>> = {
  'pages/home.yaml': {
    'meta.title': store,
    'meta.description': store,
    'hero.chips[]': store,
    'howToOrder.steps[].text': store,
    'faq.lead': store,
    'faq.askMessage': store,
    'faq.items[].answer': store,
  },
  'pages/collection.yaml': {
    freeShippingBadge: ['threshold'],
    ...plural('resultCount', ['shown', 'total']),
  },
  'pages/product.yaml': {
    servingsTemplate: ['servings'],
    addCountToCart: ['count'],
    photoButtonLabel: ['n', 'total'],
    ...plural('askTitle', ['count']),
    askQuestion: ['product'],
    freeShippingBadge: ['threshold'],
    'assurance[].text': store,
  },
  'pages/about.yaml': { 'meta.title': store, 'meta.description': store },
  'pages/contacts.yaml': {
    'meta.title': store,
    'meta.description': store,
    'contact.cards.whatsapp.prefill': store,
    'map.fallback': store,
  },
  'pages/search.yaml': {
    'meta.title': store,
    'meta.description': store,
    ...plural('resultCount', ['n', 'q']),
    shownLabel: ['shown'],
    emptyText: ['q', 'link'],
    minCharsHint: ['min'],
  },
  'pages/not-found.yaml': { 'meta.title': store, 'meta.description': store },
  'settings/whatsapp.yaml': {
    ...whatsapp,
    orderStatusDetailHeading: ['store'],
    shippingPendingNote: ['store'],
    footer: ['store'],
    missingPhoneMessage: ['store'],
  },
  'settings/site.yaml': {
    defaultTitle: store,
    defaultDescription: store,
    shareImageAlt: store,
  },
  'settings/announcement.yaml': { text: store, phoneText: store },
  'settings/header.yaml': { 'aria.logo': store },
  'settings/footer.yaml': { legalLine: [...store, 'year'] },
  'settings/cart.yaml': {
    ariaRemove: ['title'],
    ariaDecrease: ['title'],
    ariaIncrease: ['title'],
    undoRemoved: ['title'],
    priceChanged: ['title', 'price'],
    itemRemoved: ['title'],
    emptyLine2: store,
    freeShippingRemaining: ['remaining'],
    unitPriceLabel: ['price'],
    paymentNote: store,
    sentSummaryMore: ['count'],
    ordersHeading: ['count'],
    ariaOrderStatus: ['ref'],
  },
  'pages/info.yaml': { askText: store, askMessage: store },
  'settings/product-card.yaml': {
    ariaAdd: ['title'],
    ariaChoose: ['title'],
    ariaSoldOut: ['title'],
    brandFallback: store,
    ...plural('counts.flavor', ['n']),
    ...plural('counts.option', ['n']),
    ...plural('counts.product', ['n']),
    'counts.more': ['n'],
  },
  'settings/search.yaml': {
    emptyText: ['q'],
    ...plural('resultCount', ['n']),
    viewAllLabel: ['n'],
    minCharsHint: ['min'],
  },
};

const NAMES = [
  ...new Set(
    Object.values(TAKES).flatMap((fields) => Object.values(fields).flat()),
  ),
  'zzz',
];

type Path = (string | number)[];

function textPaths(value: unknown, path: Path = []): Path[] {
  if (typeof value === 'string') return [path];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) =>
    textPaths(item, [...path, Array.isArray(value) ? Number(key) : key]),
  );
}

function withText(document: unknown, path: Path, text: string): unknown {
  const copy = structuredClone(document);
  let node = copy as Record<string | number, unknown>;
  for (const key of path.slice(0, -1)) node = node[key] as typeof node;
  node[path.at(-1) as string | number] = text;
  return copy;
}

/** The field's name as TAKES writes it. */
function fieldName(document: unknown, path: Path): string {
  const { sections } = document as { sections?: { type: string }[] };
  const [first, index, ...rest] = path;
  const named =
    first === 'sections' && typeof index === 'number'
      ? [sections?.[index]?.type ?? '', ...rest]
      : path;
  return named
    .map((key) => (typeof key === 'number' ? '[]' : key))
    .join('.')
    .replaceAll('.[]', '[]');
}

describe.each(documents)('$file', ({ file, schema }) => {
  const document = readYaml(file);

  it('passes as shipped', () => {
    expect(schema.safeParse(document).error?.issues).toBeUndefined();
  });

  it('takes in each text exactly the placeholders the code fills there', () => {
    const probe = NAMES.map((name) => `{${name}}`).join(' ');
    for (const path of textPaths(document)) {
      const result = schema.safeParse(withText(document, path, probe));
      const refused = (result.error?.issues ?? [])
        .filter((issue) => issue.path.join('.') === path.join('.'))
        .flatMap((issue) => /"\{(\w+)\}"/.exec(issue.message)?.[1] ?? []);
      // A choice, a handle, a link or an image refuses no placeholder: it is not a text.
      if (refused.length === 0) continue;
      const name = fieldName(document, path);
      expect(
        NAMES.filter((token) => !refused.includes(token)).sort(),
        name,
      ).toEqual([...(TAKES[file]?.[name] ?? [])].sort());
    }
  });
});

describe('a wrong placeholder', () => {
  const issues = (language: 'es' | 'en', key: string, text: string) =>
    settingsSchema(language)
      .safeParse({
        ...(readYaml('settings/announcement.yaml') as object),
        [key]: text,
      })
      .error?.issues.map((issue) => issue.message);

  it('is named, with the ones the field takes', () => {
    expect(issues('es', 'text', 'Desde {treshold}')).toEqual([
      'El sitio no puede rellenar "{treshold}" y saldría tal como está escrito. En este campo solo puedes usar: {store}, {city}, {threshold}, {surcharge}.',
    ]);
    expect(issues('en', 'text', 'Desde {treshold}')).toEqual([
      'The site cannot fill "{treshold}", so it would show as typed. This field takes only: {store}, {city}, {threshold}, {surcharge}.',
    ]);
  });

  it('says so when the field takes none', () => {
    const header = readYaml('settings/header.yaml') as object;
    const refusal = (language: 'es' | 'en') =>
      settingsSchema(language).safeParse({ ...header, skipLabel: 'Ir {store}' })
        .error?.issues[0]?.message;
    expect(refusal('es')).toBe(
      'Quita o corrige "{store}": este campo no admite datos entre llaves y saldría tal como está escrito.',
    );
    expect(refusal('en')).toBe(
      'Remove or fix "{store}": this field takes no values in braces, so it would show as typed.',
    );
  });
});

describe('the help of a field that takes the threshold or the surcharge', () => {
  it('says where each is edited, under the store settings labels', () => {
    const json = JSON.stringify(z.toJSONSchema(settingsSchema('es')));
    for (const label of ['Envío gratis desde', 'Recargo con tarjeta (%)']) {
      expect(json).toContain(`\\"${label}\\", en los ajustes de la tienda.`);
      expect(json).toContain(`"title":"${label}"`);
    }
  });
});

describe('tokenHelp', () => {
  const threshold = {
    es: 'El monto de {threshold} se cambia en "Envío gratis desde", en los ajustes de la tienda.',
    en: 'The {threshold} amount is edited in "Free shipping threshold", in the store settings.',
  };
  const surcharge = {
    es: 'El número de {surcharge} se cambia en "Recargo con tarjeta (%)", en los ajustes de la tienda.',
    en: 'The {surcharge} number is edited in "Card surcharge pct", in the store settings.',
  };
  const both = {
    es: '{threshold} y {surcharge} se cambian en los ajustes de la tienda ("Envío gratis desde" y "Recargo con tarjeta (%)").',
    en: '{threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct").',
  };

  it.each([
    ['neither', 'Con {store}.', undefined],
    ['the threshold', 'Con {threshold}.', threshold],
    ['the surcharge', 'Con {surcharge}.', surcharge],
    ['both', 'Con {surcharge} y {threshold}.', both],
  ])('adds what a help that names %s needs', (_, help, added) => {
    expect(tokenHelp({ es: ['T', help], en: help }, STORE_TOKENS)).toEqual({
      es: ['T', added ? `${help} ${added.es}` : help],
      en: added ? `${help} ${added.en}` : help,
    });
  });

  it('adds nothing for a value the field does not accept', () => {
    const field = {
      es: ['T', '{threshold}'],
      en: ['T', '{threshold}'],
    } as const;
    expect(tokenHelp(field, ['store'])).toEqual(field);
  });
});
