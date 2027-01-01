/** The `product` page (every product page): src/content/pages/product.yaml. */
import { z } from 'astro/zod';
import {
  BUY_TEXT_DEFAULTS,
  PHOTO_BUTTON_LABEL,
  TEXT_DEFAULTS,
} from '../../content-defaults';
import { requiredError } from '../../content-messages';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS, tokenHelp } from '../../content-tokens';
import { sharedFields } from '../shared';

/** The icons of the assurance row: names of the storefront icon set. */
const ASSURANCE_ICONS = ['truck', 'clock', 'shield', 'check', 'phone'] as const;

/** The two styles of the phone's buy bar: with the labeled buttons, or in one compact row. */
const MOBILE_BARS = ['labeled', 'compact'] as const;

export const productSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, named, string, text } = sharedFields(language);
  return z.object({
    breadcrumbLabel: text(
      {
        es: [
          'Nombre de la ruta',
          'Nombre de la ruta de navegación para lectores de pantalla. Ej.: "Ruta de navegación".',
        ],
        en: 'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
      },
      [],
      TEXT_DEFAULTS.pages.product.breadcrumbLabel,
    ),
    breadcrumbHome: text({
      es: [
        'Migas: inicio',
        'Primer elemento de la ruta de navegación. Ej.: "Inicio".',
      ],
      en: 'First item of the breadcrumb, e.g. "Inicio".',
    }),
    breadcrumbShop: text({
      es: [
        'Migas: tienda',
        'Segundo elemento de la ruta de navegación, un enlace a la tienda. Ej.: "Tienda".',
      ],
      en: 'Second item of the breadcrumb, a link to the store, e.g. "Tienda".',
    }),
    flavorLegend: text({
      es: [
        'Título de sabores',
        'Texto sobre las opciones de sabor. Ej.: "Sabor". Se usa cuando las variantes del producto son sabores.',
      ],
      en: 'Label above the flavor chips, e.g. "Sabor". Used when the product\'s variants are flavors.',
    }),
    optionLegend: text({
      es: [
        'Título de presentaciones',
        'Texto sobre las opciones de presentación y otras elecciones. Ej.: "Presentación".',
      ],
      en: 'Label above the option chips (presentations and other choices), e.g. "Presentación".',
    }),
    unavailableLabel: text(
      {
        es: [
          'Texto de agotado',
          'Lo que leen los lectores de pantalla tras el nombre de una opción agotada. Ej.: "Agotado".',
        ],
        en: 'Read by screen readers after the name of an option that is sold out, e.g. "Agotado".',
      },
      [],
      TEXT_DEFAULTS.pages.product.unavailableLabel,
    ),
    servingsTemplate: text(
      {
        es: [
          'Porciones',
          'Porciones en la línea bajo el título. Conserva {servings}: el sitio lo reemplaza por el número. Ej.: "{servings} porciones".',
        ],
        en: 'Servings in the line under the title. {servings} becomes the number, e.g. "{servings} porciones".',
      },
      ['servings'],
    ),
    includesTitle: text({
      es: [
        'Título de incluye',
        'Título de la lista de productos de un combo. Ej.: "Incluye".',
      ],
      en: 'Heading of a combo\'s list of items, e.g. "Incluye".',
    }),
    benefitsTitle: text(
      {
        es: [
          'Título de beneficios',
          'Título de la lista de beneficios; solo lo leen los lectores de pantalla. Ej.: "Beneficios".',
        ],
        en: 'Heading of the benefits list, read by screen readers only, e.g. "Beneficios".',
      },
      [],
      TEXT_DEFAULTS.pages.product.benefitsTitle,
    ),
    quantityLabel: text(
      {
        es: [
          'Nombre de la cantidad',
          'Nombre del control de cantidad para lectores de pantalla. Ej.: "Cantidad".',
        ],
        en: 'Accessible name of the quantity control, e.g. "Cantidad".',
      },
      [],
      TEXT_DEFAULTS.pages.product.quantityLabel,
    ),
    quantityDecrease: text(
      {
        es: [
          'Accesible: restar',
          'Nombre del botón menos del control de cantidad para lectores de pantalla. Ej.: "Restar uno".',
        ],
        en: 'Accessible name of the minus button of the quantity control, e.g. "Restar uno".',
      },
      [],
      TEXT_DEFAULTS.pages.product.quantityDecrease,
    ),
    quantityIncrease: text(
      {
        es: [
          'Accesible: sumar',
          'Nombre del botón más del control de cantidad para lectores de pantalla. Ej.: "Sumar uno".',
        ],
        en: 'Accessible name of the plus button of the quantity control, e.g. "Sumar uno".',
      },
      [],
      TEXT_DEFAULTS.pages.product.quantityIncrease,
    ),
    addToCart: text({
      es: [
        'Botón agregar al carrito',
        'Botón que agrega al carrito la opción y la cantidad elegidas. Ej.: "Agregar al carrito".',
      ],
      en: 'Button that adds the chosen option and quantity to the cart, e.g. "Agregar al carrito".',
    }),
    orderWhatsapp: text({
      es: [
        'Botón pedir solo este producto',
        'Botón verde que pide por WhatsApp solo este producto, con el pedido ya escrito. Si el carrito tiene otros productos u otro sabor, primero pregunta (salvo que este esté agotado y no esté en el carrito). Ej.: "Pedir solo este producto".',
      ],
      en: 'Green button that orders this product alone in a WhatsApp chat; with other products or another flavor in the cart it asks first (unless this one is sold out and not in the cart). E.g. "Pedir solo este producto".',
    }),
    orderNow: t(
      string()
        .min(1, requiredError(language))
        .default(BUY_TEXT_DEFAULTS.orderNow),
      {
        es: [
          'Botón corto de WhatsApp (teléfono)',
          'El botón verde mientras la barra compacta está pegada abajo, donde solo cabe un texto muy corto. Ej.: "Pedir solo esto".',
        ],
        en: 'The green button while the compact bar is stuck to the bottom of a phone screen; keep it very short, e.g. "Pedir solo esto".',
      },
    ),
    addCountToCart: t(
      string(['count'])
        .min(1, requiredError(language))
        .default(BUY_TEXT_DEFAULTS.addCountToCart),
      {
        es: [
          'Botón agregar varios (teléfono)',
          'El botón de agregar mientras la barra está pegada abajo y la cantidad es 2 o más. Conserva {count}: el sitio lo reemplaza por la cantidad. Ej.: "Agregar {count} al carrito".',
        ],
        en: 'The add button while the bar is stuck and the quantity is 2 or more. {count} becomes the quantity, e.g. "Agregar {count} al carrito".',
      },
    ),
    askTitle: t(
      z
        .object({
          one: text(
            {
              es: [
                'Uno',
                'Cuando hay un producto en el carrito. Conserva {count}: el sitio lo rellena. Ej.: "Ya tienes {count} producto en tu carrito".',
              ],
              en: 'For one product in the cart. {count} is filled in, e.g. "Ya tienes {count} producto en tu carrito".',
            },
            ['count'],
          ),
          many: text(
            {
              es: [
                'Varios',
                'Para cualquier otra cantidad. Conserva {count}: el sitio lo rellena. Ej.: "Ya tienes {count} productos en tu carrito".',
              ],
              en: 'For any other number. {count} is filled in, e.g. "Ya tienes {count} productos en tu carrito".',
            },
            ['count'],
          ),
        })
        .default(BUY_TEXT_DEFAULTS.askTitle),
      {
        es: [
          'Pregunta: título',
          'Título del panel que aparece al tocar el botón verde cuando el carrito tiene otros productos u otro sabor.',
        ],
        en: 'Title of the panel shown when the green button is pressed with other products or another flavor in the cart.',
      },
    ),
    askQuestion: t(
      string(['product'])
        .min(1, requiredError(language))
        .default(BUY_TEXT_DEFAULTS.askQuestion),
      {
        es: [
          'Pregunta: texto',
          'Línea bajo el título del panel. Conserva {product}: el sitio lo reemplaza por el nombre del producto. Ej.: "¿Cómo quieres pedir {product}?".',
        ],
        en: 'Line under the panel\'s title. {product} becomes the product name, e.g. "¿Cómo quieres pedir {product}?".',
      },
    ),
    askAdd: t(
      string()
        .min(1, requiredError(language))
        .default(BUY_TEXT_DEFAULTS.askAdd),
      {
        es: [
          'Pregunta: agregar',
          'Opción que agrega el producto y abre el carrito. Ej.: "Agregarlo a mi carrito".',
        ],
        en: 'Choice that adds the product and opens the cart, e.g. "Agregarlo a mi carrito".',
      },
    ),
    askViewCart: t(
      string()
        .min(1, requiredError(language))
        .default(BUY_TEXT_DEFAULTS.askViewCart),
      {
        es: [
          'Pregunta: ver carrito',
          'Reemplaza a la opción de agregar cuando ese producto y sabor ya están en el carrito. Ej.: "Ver mi carrito".',
        ],
        en: 'Replaces the add choice when this product and flavor are already in the cart, e.g. "Ver mi carrito".',
      },
    ),
    askCancel: t(
      string()
        .min(1, requiredError(language))
        .default(BUY_TEXT_DEFAULTS.askCancel),
      {
        es: [
          'Pregunta: cancelar',
          'Cierra el panel sin hacer nada. Ej.: "Cancelar".',
        ],
        en: 'Closes the panel and does nothing, e.g. "Cancelar".',
      },
    ),
    mobileBar: t(
      z.enum(MOBILE_BARS).default(TEXT_DEFAULTS.pages.product.mobileBar),
      {
        es: [
          'Barra de compra en el móvil',
          'Estilo de la barra fija de abajo en el teléfono: labeled (dos filas con los botones escritos) o compact (el normal; una sola fila baja: "Agregar al carrito" y un botón corto de WhatsApp). En computadora no cambia nada.',
        ],
        en: 'Style of the fixed buy bar at the bottom of the phone screen: labeled (two rows with written buttons) or compact (the default; one short row: "Agregar al carrito" and a short WhatsApp button). Desktop is not affected.',
      },
    ),
    freeShippingBadge: text(
      {
        es: [
          'Insignia de envío gratis',
          'Insignia sobre la foto. Conserva {threshold}: el sitio lo reemplaza por el monto de envío gratis. Ej.: "Envío gratis desde {threshold}".',
        ],
        en: 'Badge on the photo. {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}".',
      },
      ['threshold'],
    ),
    imageZoom: t(z.boolean().default(TEXT_DEFAULTS.pages.product.imageZoom), {
      es: [
        'Zoom de la foto',
        'Muestra el botón de zoom en la foto del producto. Apagado: sin botón ni zoom, la foto queda como está. Los productos sin foto nunca lo tienen.',
      ],
      en: 'Show the zoom button on the product photo. Off: no button and no zoom script; the photo stays as it is. Products without a photo never get it.',
    }),
    zoomInLabel: text(
      {
        es: [
          'Nombre: ampliar',
          'Nombre del botón de zoom mientras la foto está pequeña, para lectores de pantalla. Ej.: "Ampliar foto".',
        ],
        en: 'Accessible name of the zoom button while the photo is small, e.g. "Ampliar foto".',
      },
      [],
      TEXT_DEFAULTS.pages.product.zoomInLabel,
    ),
    zoomOutLabel: text(
      {
        es: [
          'Nombre: reducir',
          'Nombre del botón de zoom mientras la foto está ampliada, para lectores de pantalla. Ej.: "Reducir foto".',
        ],
        en: 'Accessible name of the zoom button while the photo is enlarged, e.g. "Reducir foto".',
      },
      [],
      TEXT_DEFAULTS.pages.product.zoomOutLabel,
    ),
    photoButtonLabel: t(
      string(['n', 'total'])
        .min(1, requiredError(language))
        .default(PHOTO_BUTTON_LABEL),
      tokenHelp(
        {
          es: [
            'Nombre: foto pequeña',
            'Nombre de cada foto pequeña bajo la foto grande, para lectores de pantalla, cuando el producto tiene dos o más fotos. Conserva {n} (el número de la foto) y {total} (cuántas hay). Ej.: "Ver foto {n} de {total}".',
          ],
          en: 'Accessible name of each small photo under the main photo, when the product has two or more. {n} is the photo\'s number and {total} how many there are, e.g. "Ver foto {n} de {total}".',
        },
        ['n', 'total'],
      ),
    ),
    assurance: t(
      z
        .array(
          named(
            z.object({
              icon: t(z.enum(ASSURANCE_ICONS), {
                es: [
                  'Ícono',
                  'Ícono antes del texto: truck (camión), clock (reloj), shield (escudo), check (visto) o phone (teléfono).',
                ],
                en: 'Icon before the text: truck, clock, shield, check or phone.',
              }),
              text: text(
                {
                  es: [
                    'Texto',
                    'Una promesa corta en la fila bajo la información del producto. Ej.: "Quito: mismo día". Puedes usar {threshold}, {surcharge} y {store}: el sitio los rellena.',
                  ],
                  en: 'A short promise in the row under the product information, e.g. "Quito: mismo día". You can use {threshold}, {surcharge} and {store}: the site fills them in.',
                },
                STORE_TOKENS,
              ),
            }),
            { es: 'Garantía', en: 'Assurance' },
          ),
        )
        .max(4),
      {
        es: [
          'Garantías',
          'Fila de promesas bajo la información del producto, en orden: hasta 4. Lista vacía: la fila no se muestra.',
        ],
        en: 'Assurance row under the product info, in order: up to 4 items. An empty list hides the row.',
      },
    ),
    relatedEyebrow: text({
      es: [
        'Etiqueta de relacionados',
        'Línea pequeña sobre los productos relacionados. Ej.: "También te puede gustar".',
      ],
      en: 'Small label above the related products, e.g. "También te puede gustar".',
    }),
    relatedTitle: text({
      es: [
        'Título de relacionados',
        'Título de los productos relacionados. Una palabra entre asteriscos va resaltada. Ej.: "Productos *relacionados*".',
      ],
      en: 'Heading of the related products. One word between asterisks is emphasized, e.g. "Productos *relacionados*".',
    }),
    relatedLinkLabel: text({
      es: [
        'Enlace de relacionados',
        'Enlace a la categoría del producto, junto al título de los relacionados. Ej.: "Ver más".',
      ],
      en: 'Link to the product\'s category after the related products heading, e.g. "Ver más".',
    }),
    relatedCount: t(z.number().int().min(1).max(8), {
      es: [
        'Cantidad de relacionados',
        'Cuántos productos relacionados se muestran: un número entero del 1 al 8.',
      ],
      en: 'How many related products to show: a whole number from 1 to 8.',
    }),
  });
};
