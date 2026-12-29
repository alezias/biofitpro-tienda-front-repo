/**
 * The `{name}` placeholders the code fills, as plain lists: the fillers and the content schemas both
 * read them here. No imports, so either side can use them without an import cycle.
 */

/** The placeholder values, already formatted for copy: "BioFitPro", "Quito, Ecuador", "$30", "6". */
export interface StoreValues {
  readonly store: string;
  readonly city: string;
  /** Left out when the store has no free shipping. */
  readonly threshold?: string;
  /** Left out when the store has no card surcharge. */
  readonly surcharge?: string;
}

/**
 * The placeholders fillStore() fills: one key for each value of StoreValues, so a value added there must be
 * added here too. The schemas of the texts that go through fillStore() accept exactly these.
 */
export const STORE_PLACEHOLDERS: Readonly<Record<keyof StoreValues, true>> = {
  store: true,
  city: true,
  threshold: true,
  surcharge: true,
};

/**
 * The placeholders each WhatsApp message template is filled with, by its key in the WhatsApp settings:
 * the message builders fill exactly these. `{store}` is also filled in every text when the settings are
 * read, so a template may name it. The settings schema refuses a placeholder missing here, such as
 * `{phone}`.
 */
export const WHATSAPP_TEMPLATE_PLACEHOLDERS = {
  header: ['store'],
  orderRefTemplate: ['ref'],
  orderStatusTemplate: ['store', 'ref', 'date', 'time'],
  greetingTemplate: ['store'],
  lineTemplate: ['qty', 'title', 'variant', 'sku', 'unitPrice', 'lineTotal'],
  lineTemplateNoVariant: ['qty', 'title', 'sku', 'unitPrice', 'lineTotal'],
  totalTemplate: ['total'],
  shippingFreeNote: ['threshold'],
  contactTemplate: ['store', 'name', 'message'],
  contactTemplateNoName: ['store', 'message'],
  offersTemplate: ['store'],
} as const;
