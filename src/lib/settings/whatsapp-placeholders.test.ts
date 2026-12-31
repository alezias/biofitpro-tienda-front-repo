import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { WHATSAPP_TEMPLATE_PLACEHOLDERS } from '../checkout/whatsapp';
import { TEXT_DEFAULTS } from '../content-defaults';
import { STORE_PLACEHOLDERS } from './values';

/**
 * Every `{placeholder}` in the shipped WhatsApp copy must be one the code fills for that message. The allowed
 * names come from the code's own lists (WHATSAPP_TEMPLATE_PLACEHOLDERS and STORE_PLACEHOLDERS), never from a
 * copy written here, so a stray `{phone}` fails. A failure names the template and the placeholder, not the text.
 */

const CONTENT = fileURLToPath(new URL('../../content/', import.meta.url));

const readYaml = (path: string): Record<string, unknown> =>
  load(
    readFileSync(join(CONTENT, path), 'utf8').replace(/\r\n/g, '\n'),
  ) as Record<string, unknown>;

/** One message text of the shipped copy, with the placeholders the code fills for it. */
interface Copy {
  /** Where the text is, as the test name and the failure message give it. */
  readonly label: string;
  readonly text: string;
  readonly allowed: readonly string[];
}

/** The `whatsapp.yaml` keys that are not message text. */
const NOT_COPY = new Set(['kind', 'phone']);

/** The placeholder names in a text, read the way fill() reads them. */
function placeholdersIn(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name ?? '');
}

const required = (value: unknown, label: string): string => {
  if (typeof value !== 'string')
    throw new Error(`${label} is missing from the shipped copy`);
  return value;
};

/**
 * The message templates of whatsapp.yaml: each text, with the placeholders its builder fills. A template the file
 * leaves out is read from its default, the text the store sends.
 */
function settingsCopy(): Copy[] {
  const settings = {
    ...TEXT_DEFAULTS.settings.whatsapp,
    ...readYaml('settings/whatsapp.yaml'),
  };
  const lists: Readonly<Record<string, readonly string[] | undefined>> =
    WHATSAPP_TEMPLATE_PLACEHOLDERS;
  return Object.entries(settings).flatMap(([key, value]) =>
    typeof value === 'string' && !NOT_COPY.has(key)
      ? [
          {
            label: `whatsapp.yaml ${key}`,
            text: value,
            // getWhatsApp() fills {store} in every text before returning the settings, whatever the template.
            allowed: [
              'store',
              ...(Object.hasOwn(lists, key) ? (lists[key] ?? []) : []),
            ],
          },
        ]
      : [],
  );
}

/** The WhatsApp messages of the page copy: the contact card's greeting and the FAQ's question. */
function pageCopy(): Copy[] {
  const contacts = readYaml('pages/contacts.yaml') as {
    sections: { type?: unknown; cards?: { whatsapp: { prefill?: unknown } } }[];
  };
  const contact = contacts.sections.find(
    (section) => section.type === 'contact',
  );
  const home = readYaml('pages/home.yaml') as {
    sections: { type?: unknown; askMessage?: unknown }[];
  };
  const faq = home.sections.find((section) => section.type === 'faq');
  // Both go through fillStore(), so they may name the store values and no other placeholder.
  const allowed = Object.keys(STORE_PLACEHOLDERS);
  return [
    {
      label: 'pages/contacts.yaml cards.whatsapp.prefill',
      text: required(
        contact?.cards?.whatsapp.prefill,
        'pages/contacts.yaml cards.whatsapp.prefill',
      ),
      allowed,
    },
    {
      label: 'pages/home.yaml faq askMessage',
      text: required(faq?.askMessage, 'pages/home.yaml faq askMessage'),
      allowed,
    },
  ];
}

const copy: Copy[] = [...settingsCopy(), ...pageCopy()];

describe('placeholdersIn', () => {
  it('lists every placeholder name in order, repeats included', () => {
    expect(placeholdersIn('¡Hola {store}! {ref} {store} {phone}')).toEqual([
      'store',
      'ref',
      'store',
      'phone',
    ]);
  });

  it('ignores braces that are not a placeholder name', () => {
    expect(placeholdersIn('{ store } {} {a-b} {{store}}')).toEqual(['store']);
  });
});

describe('the WhatsApp copy', () => {
  it('reads the order, contact and offers templates and the page messages', () => {
    expect(copy.map((c) => c.label)).toEqual(
      expect.arrayContaining([
        'whatsapp.yaml lineTemplate',
        'whatsapp.yaml contactTemplate',
        'whatsapp.yaml offersTemplate',
        'pages/contacts.yaml cards.whatsapp.prefill',
        'pages/home.yaml faq askMessage',
      ]),
    );
  });

  it.each(copy)(
    'fills only the placeholders the code fills in $label',
    ({ text, allowed }) => {
      expect(
        placeholdersIn(text).filter((name) => !allowed.includes(name)),
      ).toEqual([]);
    },
  );
});
