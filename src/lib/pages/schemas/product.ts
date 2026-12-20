/** The `product` page (every product page): src/content/pages/product.yaml. */
import { z } from 'astro/zod';
import { text } from '../shared';

/** The icons of the assurance row: names of the storefront icon set. */
const ASSURANCE_ICONS = ['truck', 'clock', 'shield', 'check', 'phone'] as const;

export const productSchema = () =>
  z.object({
    metaSuffix: text(
      'Added after the product name in the browser tab, e.g. " — {store}". {store} becomes the store name.',
    ),
    breadcrumbLabel: text(
      'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
    ),
    breadcrumbHome: text('First item of the breadcrumb, e.g. "Inicio".'),
    breadcrumbShop: text(
      'Second item of the breadcrumb, a link to the store, e.g. "Tienda".',
    ),
    flavorLegend: text(
      'Label above the flavor chips, e.g. "Sabor". Used when the product\'s variants are flavors.',
    ),
    optionLegend: text(
      'Label above the option chips (presentations and other choices), e.g. "Presentación".',
    ),
    unavailableLabel: text(
      'Read by screen readers after the name of an option that is sold out, e.g. "Agotado".',
    ),
    servingsTemplate: text(
      'Servings in the line under the title. {servings} becomes the number, e.g. "{servings} porciones".',
    ),
    includesTitle: text('Heading of a combo\'s list of items, e.g. "Incluye".'),
    benefitsTitle: text(
      'Heading of the benefits list, read by screen readers only, e.g. "Beneficios".',
    ),
    quantityLabel: text(
      'Accessible name of the quantity control, e.g. "Cantidad".',
    ),
    quantityDecrease: text(
      'Accessible name of the minus button of the quantity control, e.g. "Restar uno".',
    ),
    quantityIncrease: text(
      'Accessible name of the plus button of the quantity control, e.g. "Sumar uno".',
    ),
    addToCart: text(
      'Button that adds the chosen option and quantity to the cart, e.g. "Agregar al carrito".',
    ),
    orderWhatsapp: text(
      'Button that opens a WhatsApp chat with the order filled in, e.g. "Pedir por WhatsApp".',
    ),
    freeShippingBadge: text(
      'Badge on the photo. {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}".',
    ),
    imageZoom: z
      .boolean()
      .default(true)
      .describe(
        'Show the zoom button on the product photo. Off: no button and no zoom script; the photo stays as it is. Products without a photo never get it.',
      ),
    zoomInLabel: text(
      'Accessible name of the zoom button while the photo is small, e.g. "Ampliar foto".',
    ),
    zoomOutLabel: text(
      'Accessible name of the zoom button while the photo is enlarged, e.g. "Reducir foto".',
    ),
    assurance: z
      .array(
        z.object({
          icon: z
            .enum(ASSURANCE_ICONS)
            .describe(
              'Icon before the text: truck, clock, shield, check or phone.',
            ),
          text: text(
            'A short promise, e.g. "Quito: mismo día". Placeholders: {threshold}, {surcharge}, {store}.',
          ),
        }),
      )
      .max(4)
      .describe(
        'Assurance row under the product info, in order: up to 4 items. An empty list hides the row.',
      ),
    relatedEyebrow: text(
      'Small label above the related products, e.g. "También te puede gustar".',
    ),
    relatedTitle: text(
      'Heading of the related products. One word between asterisks is emphasized, e.g. "Productos *relacionados*".',
    ),
    relatedLinkLabel: text(
      'Link to the product\'s category after the related products heading, e.g. "Ver más".',
    ),
    relatedCount: z
      .number()
      .int()
      .min(1)
      .max(8)
      .describe(
        'How many related products to show: a whole number from 1 to 8.',
      ),
  });
