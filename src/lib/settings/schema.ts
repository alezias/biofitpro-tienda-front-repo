/**
 * Schema of the `settings` collection: one YAML file per settings group in src/content/settings/
 * (see src/content.config.ts). The schema is a discriminated union on `kind`, so a CMS shows each
 * file the form of its group. Every field has a `.describe()`, which the CMS reads as its help.
 */
import { z } from 'astro/zod';
import {
  GA4_ID_PATTERN,
  META_PIXEL_ID_PATTERN,
  TIKTOK_PIXEL_ID_PATTERN,
} from '../analytics/ids';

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

/** A link that may also be left empty, as a cleared form field leaves it: empty means "not set". */
const optionalHttpsUrl = (description: string) =>
  z
    .union([z.literal(''), z.url({ protocol: /^https$/ })])
    .optional()
    .describe(description);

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
  reviewUrl: optionalHttpsUrl(
    'Link where customers leave a Google review (the one the QR code and the follow-up message point to). Optional: nothing on the site shows it yet. Leave empty if unknown.',
  ),
});

const whatsappSchema = z.object({
  kind: kind('whatsapp'),
  phone: phoneSchema.describe(
    "The store's WhatsApp number: digits only, country code first, 8 to 15 digits. Every WhatsApp link is built from it.",
  ),
  header: text(
    'First line of the order message. Placeholder: {store}, the store name.',
  ),
  /** May be empty: the message then has no reference line. */
  orderRefTemplate: z
    .string()
    .describe(
      'Line after the header of a cart order, with its reference. Placeholder: {ref}. May be empty: the message then has no reference line.',
    ),
  orderStatusTemplate: text(
    'First line of the message that asks about a past order, which says it is not a new one. Placeholders: {store}, the store name, {ref}, the order reference, {date} (dd/MM) and {time} (HH:mm), when the order was sent.',
  ),
  /** May be empty: the message then goes straight from the first line to the items. */
  orderStatusDetailHeading: z
    .string()
    .describe(
      'Line above the items in the message that asks about a past order, with one blank line above it. May be empty: the items then follow the first line.',
    ),
  greetingTemplate: text(
    'Opening text of the WhatsApp button on the home page. Placeholder: {store}, the store name.',
  ),
  lineTemplate: text(
    'One line per item of the order. Starts with "- " (a list item in WhatsApp) and ends with the code. Placeholders: {qty} {title} {variant} {sku} {unitPrice} {lineTotal}.',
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
    'Message from the contact form. Placeholders: {store} {name} {phone} {message}.',
  ),
  offersTemplate: text(
    'Message to receive offers. Placeholders: {store}, the store name, and {phone} (the number the buyer typed).',
  ),
  /** May be empty: the message then ends with the total. */
  footer: z.string().describe('Last line of the order message. May be empty.'),
  missingPhoneMessage: text(
    'Error shown in place of the checkout link when no number is set.',
  ),
});

/** A search-engine verification token: one word, with no spaces, quotes or angle brackets. Empty or missing means off. */
const verificationToken = (description: string) =>
  z
    .union([z.literal(''), z.string().regex(/^[^\s"'<>]+$/)])
    .optional()
    .describe(description);

const siteSchema = z.object({
  kind: kind('site'),
  name: text(
    'Store name, written once here. Other copy names it with the placeholder {store}; the footer shows it as the logo text.',
  ),
  defaultTitle: text(
    'Browser-tab title of pages that set none. Placeholder: {store}.',
  ),
  defaultDescription: text('Search and share text of pages that set none.'),
  shareImageAlt: text(
    'Text that describes the default share image, for screen readers and link previews.',
  ),
  newTabHint: text(
    'Hint, with its parentheses, that screen readers hear after the text of a link that opens in a new tab. It is not shown on the page.',
  ),
  googleSiteVerification: verificationToken(
    'Google Search Console verification: only the token (the content of the google-site-verification tag), not the whole tag. Optional: leave empty if the site is verified through DNS.',
  ),
  bingSiteVerification: verificationToken(
    'Bing Webmaster Tools verification: only the token (the content of the msvalidate.01 tag), not the whole tag. Optional: leave empty if the site is verified another way.',
  ),
});

const announcementSchema = z.object({
  kind: kind('announcement'),
  text: text(
    'Text of the bar above the header. *word* is drawn in the accent color. Placeholder: {threshold}.',
  ),
  phoneText: z
    .string()
    .optional()
    .describe(
      'Shorter text of the bar on phones, where it must fit one line. *word* is drawn in the accent color. Placeholder: {threshold}. May be empty: phones then show the text above.',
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
  skipLabel: text(
    'Label of the link that jumps past the header to the page content; it shows only when it has keyboard focus.',
  ),
  aria: z
    .object({
      logo: text('Screen-reader name of the logo link. Placeholder: {store}.'),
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
  shopAllLabel: text(
    'Link under the shop links on the phone, to the whole shop.',
  ),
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
  legalLine: text('Legal line at the bottom. Placeholders: {year}, {store}.'),
});

const navDrawerSchema = z.object({
  kind: kind('nav-drawer'),
  ariaDrawer: text('Screen-reader name of the menu panel.'),
  ariaNav: text('Screen-reader name of the menu links.'),
  ariaClose: text('Screen-reader name of the close button.'),
  cartLabel: text('Label of the menu button that opens the cart.'),
});

const cartSchema = z.object({
  kind: kind('cart'),
  title: text('Heading of the cart drawer.'),
  ariaDrawer: text('Screen-reader name of the cart drawer.'),
  clearLabel: text('Label of the button that empties the cart.'),
  ariaClear: text('Screen-reader name of the empty-cart button.'),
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
    'Free-shipping bar below the threshold, short enough to share one line with the bar on a phone. Placeholder: {remaining}, the money still missing.',
  ),
  unitPriceLabel: text(
    "Price of one unit, shown after the name of a line with two or more units, and only when it fits on the name's last line. Placeholder: {price}, for example $24.99.",
  ),
  showSubtotal: z
    .boolean()
    .describe(
      'Show the Subtotal row above Shipping and Total. Off by default: shipping is not added, so the Total is the same amount.',
    ),
  showPaymentNote: z
    .boolean()
    .describe(
      'Show the payment note right under the Total (not on the sent screen).',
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
    'Payment note under the Total, in small print. Shown when showPaymentNote is on. Placeholder: {surcharge}, the card surcharge in percent.',
  ),
  checkoutPreparing: text('Button text while a hosted checkout loads.'),
  checkoutFailedPrefix: text('Text before the error when the checkout fails.'),
  checkoutUnavailable: text('Message when no checkout is connected.'),
  sentTitle: text(
    'Title shown in the cart once the order has been sent to WhatsApp.',
  ),
  sentSummaryMore: text(
    'Line under the first three lines of the sent order summary when the order has more lines. Placeholder: {count}, how many lines are not listed.',
  ),
  sentBody: text(
    'Text under the order summary once the order has been sent to WhatsApp.',
  ),
  sentReopenLabel: text(
    'Label of the button that opens WhatsApp again with the same order message.',
  ),
  sentRestoreLabel: text(
    'Label of the small link that puts the sent order back in the cart.',
  ),
  ordersHeading: text(
    'Small heading above the table of earlier orders under the cart buttons (the newest three, each kept 24 hours; on the sent screen the order just sent is not listed).',
  ),
  orderStatusLabel: text(
    'Label of the link on each row of the earlier orders that opens WhatsApp with a message asking about that order.',
  ),
  ariaOrderStatus: text(
    'Accessible name of each order-row link. Placeholder: {ref}, the order reference.',
  ),
  moreOrdersLabel: text(
    'Button that lists the rows of the earlier orders that are hidden. Placeholder: {count}, how many there are.',
  ),
  fewerOrdersLabel: text('Button that hides those rows again.'),
});

/** A count in copy: the text for exactly one, and the text for any other number. */
const plural = (description: string) =>
  z
    .object({
      one: text('Text for exactly one. Placeholder: {n}.'),
      many: text('Text for any other number. Placeholder: {n}.'),
    })
    .describe(description);

const productCardSchema = z.object({
  kind: kind('product-card'),
  addLabel: text(
    'Visible text of the quick-add button on a card, before the plus icon, e.g. "Agregar". A sold-out card shows the sold-out badge text instead.',
  ),
  chooseLabel: text(
    'Visible text of the link to a product with choices, before the arrow icon, e.g. "Ver".',
  ),
  ariaAdd: text('Screen-reader name of the add button. Placeholder: {title}.'),
  ariaChoose: text(
    'Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: {title}.',
  ),
  ariaSoldOut: text(
    'Screen-reader name of a sold-out product. Placeholder: {title}.',
  ),
  fromLabel: text(
    'Word before the price when the options cost more than the lowest price, e.g. "Desde".',
  ),
  badges: z
    .object({
      combo: text('Badge of a combo.'),
      oferta: text('Badge of a product on offer.'),
      envio: text('Badge of a product with free shipping.'),
      agotado: text('Badge of a sold-out product.'),
    })
    .describe('Labels of the badges on the product photo.'),
  counts: z
    .object({
      flavor: plural('Number of flavors, e.g. "{n} sabores".'),
      option: plural('Number of options, e.g. "{n} opciones".'),
      product: plural(
        'Number of products: the contents of a combo, and the count on a category tile, e.g. "{n} productos".',
      ),
    })
    .describe(
      'Counts in the line under a product name and on the category tiles. {n} becomes the number.',
    ),
});

const searchSchema = z.object({
  kind: kind('search'),
  openLabel: text(
    'Screen-reader name of the header button that opens the search.',
  ),
  closeLabel: text('Screen-reader name of the button that closes the search.'),
  inputLabel: text(
    'Label of the search field. Screen readers read it; it may be hidden on screen.',
  ),
  placeholder: text('Hint text inside the empty search field.'),
  escHint: text('Key hint on the search field that closes it, e.g. "Esc".'),
  clearLabel: text('Screen-reader name of the button that empties the field.'),
  resultsLabel: text('Screen-reader name of the list of results.'),
  popularLabel: text(
    'Heading of the popular terms, shown while the field is empty.',
  ),
  categoriesLabel: text(
    'Heading of the category links, shown while the field is empty.',
  ),
  popular: z
    .array(z.string().trim().min(1))
    .min(0)
    .max(8)
    .describe(
      'Popular search terms, shown as buttons while the field is empty: 0 to 8, each a non-empty text, e.g. "proteína".',
    ),
  emptyText: text(
    'Message when no product matches. Placeholder: {q}, the text the buyer typed.',
  ),
  resultCount: plural(
    'Result count in the heading of the results, e.g. "{n} resultados".',
  ),
  viewAllLabel: text(
    'Link under the results to the full list. Placeholder: {n}, the number of results.',
  ),
  minCharsHint: text(
    'Hint shown while fewer letters than the minimum are typed. Placeholder: {min}, the minimum.',
  ),
});

/** An optional service ID: left out or empty means the service is off; anything else must match its pattern. */
const serviceId = (pattern: RegExp, description: string) =>
  z
    .union([z.literal(''), z.string().regex(pattern)])
    .optional()
    .describe(description);

const analyticsSchema = z.object({
  kind: kind('analytics'),
  ga4Id: serviceId(
    GA4_ID_PATTERN,
    'Google Analytics 4 measurement ID, like G-ABC123XYZ9. Leave empty to keep Google Analytics off.',
  ),
  metaPixelId: serviceId(
    META_PIXEL_ID_PATTERN,
    'Meta Pixel ID: digits only. Leave empty to keep the Meta Pixel off.',
  ),
  tiktokPixelId: serviceId(
    TIKTOK_PIXEL_ID_PATTERN,
    'TikTok Pixel ID: capital letters and digits. Leave empty to keep the TikTok Pixel off.',
  ),
  consentRequired: z
    .boolean()
    .default(false)
    .describe(
      'When on, no service loads and no event is sent until the visitor gives consent. There is no consent banner yet, so leave it off until one exists. Measuring only happens in a production build that has ANALYTICS=on, whatever is set here.',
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
  searchSchema,
  analyticsSchema,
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
