/**
 * Schema of the `settings` collection: one YAML file per settings group in src/content/settings/
 * (see src/content.config.ts). The schema is a discriminated union on `kind`, so a CMS shows each
 * file the form of its group. Every field has a `.describe()`, which the CMS reads as its help.
 */
import { z } from 'astro/zod';

const kind = <K extends string>(name: K) =>
  z
    .literal(name)
    .describe(
      'Which settings group this file holds. Set when the file is created; do not change it.',
    );

const text = (description: string) => z.string().min(1).describe(description);

/** Links and the map go into href and iframe src, and the CMS edits them: only https is allowed. */
const httpsUrl = (description: string) =>
  z.url({ protocol: /^https$/ }).describe(description);

const social = (network: string) =>
  z
    .object({
      handle: text(`${network} handle, as shown on the site.`),
      url: httpsUrl(`${network} profile link.`),
    })
    .describe(`${network} account.`);

/** Digits only, country code first. 8 to 15 digits is the E.164 range, so 15 is the top. */
export const phoneSchema = z.string().regex(/^\d{8,15}$/);

const storeSchema = z.object({
  kind: kind('store'),
  city: text('City line of the footer and the contact block.'),
  address: text('Street address, in the footer and the contact block.'),
  hours: text('Opening hours line, in the contact block.'),
  tiktok: social('TikTok'),
  instagram: social('Instagram'),
  linktree: httpsUrl('Link page URL (Linktree).'),
  freeShippingThreshold: z
    .number()
    .nonnegative()
    .describe(
      'Subtotal in dollars from which shipping is free. The announcement, the cart and the WhatsApp message use it.',
    ),
  cardSurchargePct: z
    .number()
    .nonnegative()
    .describe('Card surcharge in percent, 0 or more.'),
  healthDisclaimer: text('Health notice shown with the products.'),
  mapEmbedUrl: httpsUrl('Map embed link: the src of the map iframe.'),
});

const whatsappSchema = z.object({
  kind: kind('whatsapp'),
  phone: phoneSchema.describe(
    "The store's WhatsApp number: digits only, country code first, 8 to 15 digits. Every WhatsApp link is built from it.",
  ),
  header: text('First line of the order message.'),
  greetingTemplate: text(
    'Opening text of the WhatsApp button on the home page. No placeholders.',
  ),
  lineTemplate: text(
    'One line per item of the order. Placeholders: {qty} {title} {variant} {sku} {unitPrice} {lineTotal}.',
  ),
  lineTemplateNoVariant: text(
    'Same as the item line, for products without variants (no {variant}).',
  ),
  totalTemplate: text('Total line of the order. Placeholder: {total}.'),
  shippingFreeNote: text(
    'Shipping line when the subtotal reaches the free-shipping threshold. Placeholder: {threshold}.',
  ),
  shippingPendingNote: text('Shipping line below the threshold.'),
  contactTemplate: text(
    'Message from the contact form. Placeholders: {name} {phone} {message}.',
  ),
  offersTemplate: text(
    'Message to receive offers. Placeholder: {phone} (the number the buyer typed).',
  ),
  /** May be empty: the message then ends with the total. */
  footer: z.string().describe('Last line of the order message. May be empty.'),
  missingPhoneMessage: text(
    'Error shown in place of the checkout link when no number is set.',
  ),
});

const siteSchema = z.object({
  kind: kind('site'),
  name: text('Store name, in the header and the cart drawer.'),
  defaultTitle: text('Browser-tab title of pages that set none.'),
  defaultDescription: text('Search and share text of pages that set none.'),
});

const announcementSchema = z.object({
  kind: kind('announcement'),
  text: text(
    'Text of the bar above the header. *word* is drawn in the accent color. Placeholder: {threshold}.',
  ),
});

const headerSchema = z.object({
  kind: kind('header'),
  nav: z
    .object({
      home: text('Label of the home link.'),
      shop: text('Label of the shop link.'),
      combos: text('Label of the combos link.'),
      about: text('Label of the about link.'),
      contact: text('Label of the contact link.'),
    })
    .describe('Labels of the main menu, in the order they show.'),
  whatsappLabel: text('Label of the WhatsApp button.'),
  aria: z
    .object({
      logo: text('Screen-reader name of the logo link.'),
      nav: text('Screen-reader name of the main menu.'),
      cart: text('Screen-reader name of the cart button.'),
      menu: text('Screen-reader name of the menu button on small screens.'),
    })
    .describe('Screen-reader names of the header controls.'),
  theme: z
    .object({
      toLight: text(
        'Screen-reader name of the theme button while the page is dark.',
      ),
      toDark: text(
        'Screen-reader name of the theme button while the page is light.',
      ),
    })
    .describe('Screen-reader names of the light and dark theme button.'),
});

const footerSchema = z.object({
  kind: kind('footer'),
  tagline: text('Line under the logo in the footer.'),
  whatsappButton: text('Label of the WhatsApp button in the footer.'),
  shopTitle: text('Heading of the shop column.'),
  helpTitle: text('Heading of the help column.'),
  help: z
    .object({
      faq: text('Label of the questions link (home page questions).'),
      payment: text('Label of the payment link (home page questions).'),
      shipping: text('Label of the shipping link (home page questions).'),
      about: text('Label of the about link.'),
    })
    .describe('Links of the help column.'),
  contactTitle: text('Heading of the contact column.'),
  whatsappLabel: text('Caption before the WhatsApp number.'),
  instagramLabel: text('Caption before the Instagram handle.'),
  tiktokLabel: text('Caption before the TikTok handle.'),
  legalLine: text('Legal line at the bottom. Placeholder: {year}.'),
});

const navDrawerSchema = z.object({
  kind: kind('nav-drawer'),
  ariaDrawer: text('Screen-reader name of the menu panel.'),
  ariaNav: text('Screen-reader name of the menu links.'),
  ariaClose: text('Screen-reader name of the close button.'),
});

const cartSchema = z.object({
  kind: kind('cart'),
  title: text('Heading of the cart drawer.'),
  ariaDrawer: text('Screen-reader name of the cart drawer.'),
  ariaClose: text('Screen-reader name of the close button.'),
  ariaRemove: text(
    'Screen-reader name of the remove button of a line. Placeholder: {title}.',
  ),
  ariaDecrease: text('Screen-reader name of the minus button of a line.'),
  ariaIncrease: text('Screen-reader name of the plus button of a line.'),
  emptyLine1: text('First line of an empty cart.'),
  emptyLine2: text('Second line of an empty cart. Placeholder: {threshold}.'),
  freeShippingDone: text(
    'Free-shipping bar once the subtotal reaches the threshold.',
  ),
  freeShippingRemaining: text(
    'Free-shipping bar below the threshold. Placeholder: {remaining}, the money still missing.',
  ),
  subtotalLabel: text('Label of the subtotal.'),
  shippingLabel: text('Label of the shipping row.'),
  shippingFreeValue: text('Shipping value from the threshold on.'),
  shippingPendingValue: text('Shipping value below the threshold.'),
  totalLabel: text('Label of the total.'),
  checkoutLabel: text('Label of the checkout button (WhatsApp).'),
  continueLabel: text(
    'Label of the button that closes the cart and keeps shopping.',
  ),
  paymentNote: text(
    'Payment note under the buttons. Placeholder: {surcharge}, the card surcharge in percent.',
  ),
  checkoutPreparing: text('Button text while a hosted checkout loads.'),
  checkoutFailedPrefix: text('Text before the error when the checkout fails.'),
  checkoutUnavailable: text('Message when no checkout is connected.'),
});

const productCardSchema = z.object({
  kind: kind('product-card'),
  ariaAdd: text('Screen-reader name of the add button. Placeholder: {title}.'),
  ariaChoose: text(
    'Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: {title}.',
  ),
  ariaSoldOut: text(
    'Screen-reader name of a sold-out product. Placeholder: {title}.',
  ),
});

/** Every settings group. A file whose `kind` is not one of these is refused. */
export const settingsSchema = z.discriminatedUnion('kind', [
  storeSchema,
  whatsappSchema,
  siteSchema,
  announcementSchema,
  headerSchema,
  footerSchema,
  navDrawerSchema,
  cartSchema,
  productCardSchema,
]);

/** One settings file, as the collection holds it: any of the groups above. */
type SettingsData = z.infer<typeof settingsSchema>;

/** The name of a settings group: the file name without its extension. */
export type SettingsKind = SettingsData['kind'];

/** The parsed settings of one group, `kind` included. */
export type Settings<K extends SettingsKind> = Extract<
  SettingsData,
  { kind: K }
>;

/** The WhatsApp settings without their `kind`, as the checkout code takes them. */
export type WhatsAppSettings = Omit<Settings<'whatsapp'>, 'kind'>;
