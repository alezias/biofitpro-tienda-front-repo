/** The `cart` settings group: src/content/settings/cart.yaml. */
import { z } from 'astro/zod';
import { CART_TEXT_DEFAULTS, TEXT_DEFAULTS } from '../../content-defaults';
import { requiredError } from '../../content-messages';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { fieldKit } from '../shared';

export const cartSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, string, text } = fieldKit(language);
  const laterText = (
    key: keyof typeof CART_TEXT_DEFAULTS,
    field: FieldText,
    tokens: readonly string[] = [],
  ) =>
    t(
      string(tokens)
        .min(1, requiredError(language))
        .default(CART_TEXT_DEFAULTS[key]),
      field,
    );
  return z.object({
    kind: kind('cart'),
    title: text({
      es: ['Título del carrito', 'Título del panel del carrito.'],
      en: 'Heading of the cart drawer.',
    }),
    ariaDrawer: text(
      {
        es: [
          'Accesible: carrito',
          'Nombre del panel del carrito para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the cart drawer.',
      },
      [],
      TEXT_DEFAULTS.settings.cart.ariaDrawer,
    ),
    clearLabel: text({
      es: ['Vaciar', 'Texto del botón que vacía el carrito.'],
      en: 'Label of the button that empties the cart.',
    }),
    ariaClear: text(
      {
        es: [
          'Accesible: vaciar',
          'Nombre del botón de vaciar el carrito para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the empty-cart button.',
      },
      [],
      TEXT_DEFAULTS.settings.cart.ariaClear,
    ),
    ariaClose: text(
      {
        es: [
          'Accesible: cerrar el carrito',
          'Nombre del botón de cerrar el carrito para lectores de pantalla.',
        ],
        en: 'Screen-reader name of the close button.',
      },
      [],
      TEXT_DEFAULTS.settings.cart.ariaClose,
    ),
    ariaRemove: text(
      {
        es: [
          'Accesible: quitar',
          'Nombre del botón de quitar una línea, para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Screen-reader name of the remove button of a line. Placeholder: {title}.',
      },
      ['title'],
      TEXT_DEFAULTS.settings.cart.ariaRemove,
    ),
    ariaDecrease: text(
      {
        es: [
          'Accesible: restar',
          'Nombre del botón menos de una línea, para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Screen-reader name of the minus button of a line. Placeholder: {title}.',
      },
      ['title'],
      TEXT_DEFAULTS.settings.cart.ariaDecrease,
    ),
    ariaIncrease: text(
      {
        es: [
          'Accesible: sumar',
          'Nombre del botón más de una línea, para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Screen-reader name of the plus button of a line. Placeholder: {title}.',
      },
      ['title'],
      TEXT_DEFAULTS.settings.cart.ariaIncrease,
    ),
    undoRemoved: laterText(
      'undoRemoved',
      {
        es: [
          'Producto quitado',
          'Aviso tras quitar un producto del carrito, junto al botón de deshacer. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Line shown after a product is removed from the cart, beside the undo button. Placeholder: {title}.',
      },
      ['title'],
    ),
    undoCleared: laterText('undoCleared', {
      es: [
        'Carrito vaciado',
        'Aviso tras vaciar el carrito, junto al botón de deshacer.',
      ],
      en: 'Line shown after the cart is emptied, beside the undo button.',
    }),
    undoLabel: laterText('undoLabel', {
      es: [
        'Deshacer',
        'Texto del botón que devuelve al carrito lo que se acaba de quitar.',
      ],
      en: 'Label of the button that puts back what was just removed from the cart.',
    }),
    priceChanged: laterText(
      'priceChanged',
      {
        es: [
          'Aviso de precio nuevo',
          'Aviso en el carrito cuando cambió el precio de un producto guardado. Conserva {title} (el sitio lo reemplaza por el nombre del producto y su sabor) y {price} (el precio nuevo de una unidad).',
        ],
        en: 'Note in the cart when the price of a saved product changed. Placeholders: {title}, the product and its flavor, and {price}, the new price of one unit.',
      },
      ['title', 'price'],
    ),
    itemRemoved: laterText(
      'itemRemoved',
      {
        es: [
          'Aviso de producto agotado',
          'Aviso en el carrito cuando un producto guardado se agotó o ya no se vende y se quita solo. Conserva {title}: el sitio lo reemplaza por el nombre del producto y su sabor.',
        ],
        en: 'Note in the cart when a saved product sold out or is no longer sold and was taken out. Placeholder: {title}, the product and its flavor.',
      },
      ['title'],
    ),
    emptyLine1: text({
      es: [
        'Carrito vacío (título)',
        'Título del carrito vacío, bajo el ícono.',
      ],
      en: 'Heading of an empty cart, under the icon.',
    }),
    emptyLine2: text(
      {
        es: [
          'Carrito vacío (envío gratis)',
          'Línea bajo el título del carrito vacío. Conserva {threshold}: el sitio lo reemplaza por el mínimo de envío gratis. No se muestra si la tienda no tiene envío gratis ("Envío gratis desde" vacío).',
        ],
        en: 'Line under the heading of an empty cart. Placeholder: {threshold}. Not shown when the store has no free shipping ("Free shipping threshold" empty).',
      },
      STORE_TOKENS,
    ),
    emptyButtonLabel: text({
      es: [
        'Carrito vacío (botón)',
        'Texto del botón del carrito vacío que lleva a la tienda. Bajo el botón se ven las primeras cuatro categorías.',
      ],
      en: 'Label of the button of an empty cart that goes to the shop. The first four categories show under it.',
    }),
    freeShippingDone: text({
      es: [
        'Envío gratis (barra)',
        'Barra de envío gratis cuando el subtotal llega al mínimo.',
      ],
      en: 'Free-shipping bar once the subtotal reaches the threshold.',
    }),
    freeShippingRemaining: text(
      {
        es: [
          'Faltan para envío gratis',
          'Barra de envío gratis cuando el subtotal no llega al mínimo; debe ser corta, porque en el teléfono comparte una línea con la barra. Conserva {remaining}: el sitio lo reemplaza por el dinero que falta.',
        ],
        en: 'Free-shipping bar below the threshold, short enough to share one line with the bar on a phone. Placeholder: {remaining}, the money still missing.',
      },
      ['remaining'],
    ),
    unitPriceLabel: text(
      {
        es: [
          'Precio por unidad',
          'Precio de una unidad, que se muestra tras el nombre de una línea con dos o más unidades, y solo cuando cabe en la última línea del nombre. Conserva {price}: el sitio lo reemplaza por el precio, p. ej. $24.99.',
        ],
        en: "Price of one unit, shown after the name of a line with two or more units, and only when it fits on the name's last line. Placeholder: {price}, for example $24.99.",
      },
      ['price'],
    ),
    showSubtotal: t(z.boolean(), {
      es: [
        'Mostrar subtotal',
        'Muestra la fila Subtotal sobre Envío y Total. Apagado por defecto: el envío no se suma, así que el Total es el mismo monto.',
      ],
      en: 'Show the Subtotal row above Shipping and Total. Off by default: shipping is not added, so the Total is the same amount.',
    }),
    showPaymentNote: t(z.boolean(), {
      es: [
        'Mostrar nota de pago',
        'Muestra la nota de pago justo bajo el Total (no en la pantalla de pedido enviado).',
      ],
      en: 'Show the payment note right under the Total (not on the sent screen).',
    }),
    subtotalLabel: text({
      es: ['Subtotal', 'Texto de la fila del subtotal.'],
      en: 'Label of the subtotal.',
    }),
    shippingLabel: text({
      es: ['Envío', 'Texto de la fila del envío.'],
      en: 'Label of the shipping row.',
    }),
    shippingFreeValue: text({
      es: [
        'Envío: gratis',
        'Valor de la fila del envío cuando el subtotal llega al mínimo.',
      ],
      en: 'Shipping value from the threshold on.',
    }),
    shippingPendingValue: text({
      es: [
        'Envío: pendiente',
        'Valor de la fila del envío cuando el subtotal no llega al mínimo.',
      ],
      en: 'Shipping value below the threshold, and always when the store has no free shipping.',
    }),
    totalLabel: text({
      es: ['Total', 'Texto de la fila del total.'],
      en: 'Label of the total.',
    }),
    checkoutLabel: text({
      es: [
        'Botón finalizar compra',
        'Texto del botón de finalizar la compra (WhatsApp).',
      ],
      en: 'Label of the checkout button (WhatsApp).',
    }),
    continueLabel: text({
      es: [
        'Seguir comprando',
        'Texto del botón que cierra el carrito para seguir comprando.',
      ],
      en: 'Label of the button that closes the cart and keeps shopping.',
    }),
    paymentNote: text(
      {
        es: [
          'Nota de pago',
          'Nota de pago bajo el Total, en letra pequeña. Se muestra cuando "Mostrar nota de pago" está encendido. Conserva {surcharge}: el sitio lo reemplaza por el recargo con tarjeta, en porcentaje.',
        ],
        en: 'Payment note under the Total, in small print. Shown when showPaymentNote is on. Placeholder: {surcharge}, the card surcharge in percent.',
      },
      STORE_TOKENS,
    ),
    checkoutPreparing: text(
      {
        es: [
          'Preparando pago',
          'Texto del botón mientras carga un pago externo.',
        ],
        en: 'Button text while a hosted checkout loads.',
      },
      [],
      TEXT_DEFAULTS.settings.cart.checkoutPreparing,
    ),
    checkoutFailedPrefix: text(
      {
        es: [
          'Prefijo de error',
          'Texto que va antes del error cuando falla el pago.',
        ],
        en: 'Text before the error when the checkout fails.',
      },
      [],
      TEXT_DEFAULTS.settings.cart.checkoutFailedPrefix,
    ),
    checkoutUnavailable: text(
      {
        es: ['Sin checkout', 'Mensaje cuando no hay un pago conectado.'],
        en: 'Message when no checkout is connected.',
      },
      [],
      TEXT_DEFAULTS.settings.cart.checkoutUnavailable,
    ),
    sentTitle: text({
      es: [
        'Pedido enviado: título',
        'Título del carrito una vez que el pedido se envió por WhatsApp.',
      ],
      en: 'Title shown in the cart once the order has been sent to WhatsApp.',
    }),
    sentSummaryMore: text(
      {
        es: [
          'Pedido enviado: y N más',
          'Línea bajo las tres primeras del resumen del pedido enviado, cuando el pedido tiene más líneas. Conserva {count}: el sitio lo reemplaza por cuántas líneas no se listan.',
        ],
        en: 'Line under the first three lines of the sent order summary when the order has more lines. Placeholder: {count}, how many lines are not listed.',
      },
      ['count'],
    ),
    sentBody: text({
      es: [
        'Pedido enviado: texto',
        'Texto bajo el resumen del pedido, una vez enviado por WhatsApp.',
      ],
      en: 'Text under the order summary once the order has been sent to WhatsApp.',
    }),
    sentReopenLabel: text({
      es: [
        'Abrir WhatsApp de nuevo',
        'Texto del botón que abre WhatsApp otra vez con el mismo mensaje del pedido.',
      ],
      en: 'Label of the button that opens WhatsApp again with the same order message.',
    }),
    sentRestoreLabel: text({
      es: [
        'Recuperar mi carrito',
        'Texto del enlace pequeño que devuelve el pedido enviado al carrito.',
      ],
      en: 'Label of the small link that puts the sent order back in the cart.',
    }),
    ordersHeading: text(
      {
        es: [
          'Pedidos anteriores',
          'Texto de la fila que abre la tabla de pedidos anteriores bajo los botones del carrito; la tabla está cerrada al abrir el carrito (los tres más nuevos, cada uno 24 horas; en la pantalla de enviado no aparece el pedido que se acaba de enviar). Conserva {count}: el sitio lo reemplaza por cuántos pedidos hay.',
        ],
        en: 'Text of the row that opens the table of earlier orders under the cart buttons; the table is closed when the cart opens (the newest three, each kept 24 hours; on the sent screen the order just sent is not listed). Placeholder: {count}, how many orders there are.',
      },
      ['count'],
    ),
    orderStatusLabel: text({
      es: [
        'Consultar pedido',
        'Texto del enlace de cada fila de pedidos anteriores: abre WhatsApp con un mensaje que pregunta por ese pedido.',
      ],
      en: 'Label of the link on each row of the earlier orders that opens WhatsApp with a message asking about that order.',
    }),
    ariaOrderStatus: text(
      {
        es: [
          'Consultar pedido por WhatsApp',
          'Nombre del enlace de cada fila de pedido para lectores de pantalla. Conserva {ref}: el sitio lo reemplaza por la referencia del pedido.',
        ],
        en: 'Accessible name of each order-row link. Placeholder: {ref}, the order reference.',
      },
      ['ref'],
      TEXT_DEFAULTS.settings.cart.ariaOrderStatus,
    ),
  });
};
