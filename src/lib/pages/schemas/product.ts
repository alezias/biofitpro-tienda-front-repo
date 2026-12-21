/** The `product` page (every product page): src/content/pages/product.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { sharedFields } from '../shared';

/** The icons of the assurance row: names of the storefront icon set. */
const ASSURANCE_ICONS = ['truck', 'clock', 'shield', 'check', 'phone'] as const;

/** The two styles of the phone's buy bar: with the labeled buttons, or in one compact row. */
const MOBILE_BARS = ['labeled', 'compact'] as const;

export const productSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, text } = sharedFields(language);
  return z.object({
    metaSuffix: text({
      es: [
        'Sufijo del título',
        'Texto que se agrega tras el nombre del producto en la pestaña del navegador. Ej.: " — {store}". Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
      ],
      en: 'Added after the product name in the browser tab, e.g. " — {store}". {store} becomes the store name.',
    }),
    breadcrumbLabel: text({
      es: [
        'Nombre de la ruta',
        'Nombre de la ruta de navegación para lectores de pantalla. Ej.: "Ruta de navegación".',
      ],
      en: 'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
    }),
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
    unavailableLabel: text({
      es: [
        'Texto de agotado',
        'Lo que leen los lectores de pantalla tras el nombre de una opción agotada. Ej.: "Agotado".',
      ],
      en: 'Read by screen readers after the name of an option that is sold out, e.g. "Agotado".',
    }),
    servingsTemplate: text({
      es: [
        'Porciones',
        'Porciones en la línea bajo el título. Conserva {servings}: el sitio lo reemplaza por el número. Ej.: "{servings} porciones".',
      ],
      en: 'Servings in the line under the title. {servings} becomes the number, e.g. "{servings} porciones".',
    }),
    includesTitle: text({
      es: [
        'Título de incluye',
        'Título de la lista de productos de un combo. Ej.: "Incluye".',
      ],
      en: 'Heading of a combo\'s list of items, e.g. "Incluye".',
    }),
    benefitsTitle: text({
      es: [
        'Título de beneficios',
        'Título de la lista de beneficios; solo lo leen los lectores de pantalla. Ej.: "Beneficios".',
      ],
      en: 'Heading of the benefits list, read by screen readers only, e.g. "Beneficios".',
    }),
    quantityLabel: text({
      es: [
        'Nombre de la cantidad',
        'Nombre del control de cantidad para lectores de pantalla. Ej.: "Cantidad".',
      ],
      en: 'Accessible name of the quantity control, e.g. "Cantidad".',
    }),
    quantityDecrease: text({
      es: [
        'Accesible: restar',
        'Nombre del botón menos del control de cantidad para lectores de pantalla. Ej.: "Restar uno".',
      ],
      en: 'Accessible name of the minus button of the quantity control, e.g. "Restar uno".',
    }),
    quantityIncrease: text({
      es: [
        'Accesible: sumar',
        'Nombre del botón más del control de cantidad para lectores de pantalla. Ej.: "Sumar uno".',
      ],
      en: 'Accessible name of the plus button of the quantity control, e.g. "Sumar uno".',
    }),
    addToCart: text({
      es: [
        'Botón agregar al carrito',
        'Botón que agrega al carrito la opción y la cantidad elegidas. Ej.: "Agregar al carrito".',
      ],
      en: 'Button that adds the chosen option and quantity to the cart, e.g. "Agregar al carrito".',
    }),
    orderWhatsapp: text({
      es: [
        'Botón pedir por WhatsApp',
        'Botón que abre un chat de WhatsApp con el pedido ya escrito. Ej.: "Pedir por WhatsApp".',
      ],
      en: 'Button that opens a WhatsApp chat with the order filled in, e.g. "Pedir por WhatsApp".',
    }),
    mobileBar: t(z.enum(MOBILE_BARS).default('labeled'), {
      es: [
        'Barra de compra en el móvil',
        'Estilo de la barra fija de abajo en el teléfono: labeled (dos filas con los botones escritos, como hasta ahora) o compact (una sola fila baja: cantidad, "Agregar al carrito" y un botón redondo de WhatsApp solo con el ícono). En computadora no cambia nada.',
      ],
      en: 'Style of the fixed buy bar at the bottom of the phone screen: labeled (two rows with written buttons, as before) or compact (one short row: quantity, "Agregar al carrito" and a round icon-only WhatsApp button). Desktop is not affected.',
    }),
    freeShippingBadge: text({
      es: [
        'Insignia de envío gratis',
        'Insignia sobre la foto. Conserva {threshold}: el sitio lo reemplaza por el monto de envío gratis. Ej.: "Envío gratis desde {threshold}".',
      ],
      en: 'Badge on the photo. {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}".',
    }),
    imageZoom: t(z.boolean().default(true), {
      es: [
        'Zoom de la foto',
        'Muestra el botón de zoom en la foto del producto. Apagado: sin botón ni zoom, la foto queda como está. Los productos sin foto nunca lo tienen.',
      ],
      en: 'Show the zoom button on the product photo. Off: no button and no zoom script; the photo stays as it is. Products without a photo never get it.',
    }),
    zoomInLabel: text({
      es: [
        'Nombre: ampliar',
        'Nombre del botón de zoom mientras la foto está pequeña, para lectores de pantalla. Ej.: "Ampliar foto".',
      ],
      en: 'Accessible name of the zoom button while the photo is small, e.g. "Ampliar foto".',
    }),
    zoomOutLabel: text({
      es: [
        'Nombre: reducir',
        'Nombre del botón de zoom mientras la foto está ampliada, para lectores de pantalla. Ej.: "Reducir foto".',
      ],
      en: 'Accessible name of the zoom button while the photo is enlarged, e.g. "Reducir foto".',
    }),
    assurance: t(
      z
        .array(
          z.object({
            icon: t(z.enum(ASSURANCE_ICONS), {
              es: [
                'Ícono',
                'Ícono antes del texto: truck (camión), clock (reloj), shield (escudo), check (visto) o phone (teléfono).',
              ],
              en: 'Icon before the text: truck, clock, shield, check or phone.',
            }),
            text: text({
              es: [
                'Texto',
                'Una promesa corta. Ej.: "Quito: mismo día". Puede llevar {threshold}, {surcharge} y {store}; déjalos tal cual: el sitio los reemplaza.',
              ],
              en: 'A short promise, e.g. "Quito: mismo día". Placeholders: {threshold}, {surcharge}, {store}.',
            }),
          }),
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
