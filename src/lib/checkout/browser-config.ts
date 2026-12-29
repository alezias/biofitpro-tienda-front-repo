/**
 * Reads the settings the layout writes into <body> for the cart script: the WhatsApp settings in
 * data-whatsapp and the cart copy in data-cart-copy (D4). The script reads them here instead of
 * importing the JSON. The layout writes them from the same files, so a check of each key's type is
 * enough to catch a broken attribute.
 */
import type { WhatsAppBrowserSettings } from '../settings';
import type { Settings } from '../settings/schema';

/** The yes/no settings of the cart file that change what the drawer shows. */
export interface CartSwitches {
  showSubtotal: boolean;
  showPaymentNote: boolean;
}

/**
 * The cart copy by key, taken from the cart settings: every field except the `kind` tag and the two
 * switches. Some values hold `{name}` placeholders, which the script fills. A key renamed in the
 * schema is a compile error where the copy is read.
 */
export type CartCopy = Omit<Settings<'cart'>, 'kind' | keyof CartSwitches>;

export interface CartConfig {
  whatsapp: WhatsAppBrowserSettings;
  copy: CartCopy;
  switches: CartSwitches;
}

/**
 * The type each key of the WhatsApp settings must have. Typed by key, so a new key in the settings
 * is a compile error here until it is listed.
 */
const WHATSAPP_TYPES: Record<
  keyof WhatsAppBrowserSettings,
  'string' | 'number or null'
> = {
  phone: 'string',
  header: 'string',
  orderRefTemplate: 'string',
  orderStatusTemplate: 'string',
  orderStatusDetailHeading: 'string',
  greetingTemplate: 'string',
  lineTemplate: 'string',
  lineTemplateNoVariant: 'string',
  totalTemplate: 'string',
  shippingFreeNote: 'string',
  shippingPendingNote: 'string',
  contactTemplate: 'string',
  contactTemplateNoName: 'string',
  offersTemplate: 'string',
  footer: 'string',
  missingPhoneMessage: 'string',
  freeShippingThreshold: 'number or null',
  orderPrefix: 'string',
};

/** The entries of a JSON object held by a data attribute. Anything else is an error. */
function entriesOf(text: string, attribute: string): [string, unknown][] {
  const value: unknown = JSON.parse(text);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${attribute} must hold a JSON object`);
  }
  return Object.entries(value);
}

function attributeText(text: string | undefined, attribute: string): string {
  if (text === undefined)
    throw new Error(`${attribute} is missing from <body>`);
  return text;
}

/** The WhatsApp settings of data-whatsapp, with every key checked for its type. */
export function parseWhatsAppSettings(
  text: string | undefined,
): WhatsAppBrowserSettings {
  const attribute = 'data-whatsapp';
  const fields = new Map(entriesOf(attributeText(text, attribute), attribute));
  for (const [key, type] of Object.entries(WHATSAPP_TYPES)) {
    const value = fields.get(key);
    const valid =
      type === 'string'
        ? typeof value === 'string'
        : value === null || typeof value === 'number';
    if (!valid) {
      throw new Error(
        `${attribute}: "${key}" must be a ${type === 'string' ? type : 'number'}`,
      );
    }
  }
  return Object.fromEntries(fields) as WhatsAppBrowserSettings;
}

/**
 * The cart settings of data-cart-copy: the two switches must be yes/no values, every other value
 * must be text (the copy).
 */
export function parseCartSettings(text: string | undefined): {
  copy: CartCopy;
  switches: CartSwitches;
} {
  const attribute = 'data-cart-copy';
  const fields = new Map(entriesOf(attributeText(text, attribute), attribute));
  const switchValue = (key: keyof CartSwitches): boolean => {
    const value = fields.get(key);
    if (typeof value !== 'boolean') {
      throw new Error(`${attribute}: "${key}" must be true or false`);
    }
    return value;
  };
  const switches: CartSwitches = {
    showSubtotal: switchValue('showSubtotal'),
    showPaymentNote: switchValue('showPaymentNote'),
  };
  fields.delete('showSubtotal');
  fields.delete('showPaymentNote');
  const entries: [string, string][] = [];
  for (const [key, value] of fields) {
    if (typeof value !== 'string') {
      throw new Error(`${attribute}: "${key}" must be a string`);
    }
    entries.push([key, value]);
  }
  // The layout writes every key of the cart file, so the type of each value is checked here and the
  // set of keys is not: the typed copy makes a renamed key a compile error where it is read.
  return { copy: Object.fromEntries(entries) as CartCopy, switches };
}

/**
 * Where the cart script reads its settings: <body>, or in the CMS preview the element the layout adds for it,
 * whose presence also says that the drawer marks what it draws.
 */
export function cartConfigSource(doc: Document): {
  data: DOMStringMap;
  marks: boolean;
} {
  const preview = doc.getElementById('cart-preview-data');
  return { data: (preview ?? doc.body).dataset, marks: preview !== null };
}

/** Everything the cart script needs, from the dataset of <body> (or of the preview's element). */
export function readCartConfig(data: DOMStringMap): CartConfig {
  return {
    whatsapp: parseWhatsAppSettings(data.whatsapp),
    ...parseCartSettings(data.cartCopy),
  };
}
