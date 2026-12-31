/**
 * The defaults of texts and switches that a store's files may leave out: the schema of each field reads its
 * default from here when the file has no value. One file, grouped by document, so a store in another language
 * swaps this file and nothing else. The values are Spanish site text.
 *
 * A value the file writes always wins. Most of these fields are hidden in the CMS (`uiHints` in anangke.json),
 * so an editor does not see them; a developer who wants another value writes it in the file.
 */

/** Cart texts added after the first launch. The cart schema and the cart layout both fall back to these. */
export const CART_TEXT_DEFAULTS = {
  undoRemoved: 'Se quitó {title}',
  undoCleared: 'Se vació el carrito',
  undoLabel: 'Deshacer',
  priceChanged: 'Cambió el precio: {title} ahora cuesta {price}',
  itemRemoved: 'Se quitó {title}: ya no está disponible',
} as const;

/** Texts of the short buy bar and of the question asked before ordering one product with a filled cart. */
export const BUY_TEXT_DEFAULTS = {
  orderNow: 'Pedir solo esto',
  addCountToCart: 'Agregar {count} al carrito',
  askTitle: {
    one: 'Ya tienes {count} producto en tu carrito',
    many: 'Ya tienes {count} productos en tu carrito',
  },
  askQuestion: '¿Cómo quieres pedir {product}?',
  askAdd: 'Agregarlo a mi carrito',
  askViewCart: 'Ver mi carrito',
  askCancel: 'Cancelar',
};

/** The grouped defaults: settings files by their name, pages by their template. */
export const TEXT_DEFAULTS = {
  settings: {
    header: {
      skipLabel: 'Saltar al contenido',
      aria: {
        logo: '{store}, ir al inicio',
        nav: 'Principal',
        cart: 'Abrir carrito',
        menu: 'Abrir menú',
      },
      theme: {
        toLight: 'Activar modo claro',
        toDark: 'Activar modo oscuro',
      },
    },
    'nav-drawer': {
      ariaDrawer: 'Navegación',
      ariaNav: 'Principal',
      ariaClose: 'Cerrar menú',
    },
    'product-card': {
      ariaAdd: 'Agregar {title} al carrito',
      ariaChoose: 'Elegir opciones de {title}',
      ariaSoldOut: '{title}: agotado',
    },
    search: {
      openLabel: 'Buscar productos',
      closeLabel: 'Cerrar búsqueda',
      inputLabel: 'Buscar productos',
      resultsLabel: 'Resultados de la búsqueda',
      escHint: 'Esc',
      ariaClear: 'Borrar búsqueda',
      viewAllBaseLabel: 'Ver todos los resultados',
    },
    cart: {
      ariaDrawer: 'Carrito de compras',
      ariaClear: 'Vaciar carrito',
      ariaClose: 'Cerrar carrito',
      ariaRemove: 'Quitar {title} del carrito',
      ariaDecrease: 'Reducir cantidad de {title}',
      ariaIncrease: 'Aumentar cantidad de {title}',
      ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
      checkoutPreparing: 'Preparando pedido…',
      checkoutFailedPrefix: 'No se pudo completar el pedido: ',
      checkoutUnavailable: 'El pedido no está disponible en este momento.',
    },
    whatsapp: {
      missingPhoneMessage:
        'El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.',
      orderRefTemplate: 'Pedido: {ref}',
      lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
      lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
      totalTemplate: 'Total: {total}',
    },
    site: {
      titleSeparator: '—',
      newTabHint: '(se abre en una pestaña nueva)',
    },
    analytics: {
      consentRequired: false,
    },
  },
  pages: {
    product: {
      breadcrumbLabel: 'Ruta de navegación',
      unavailableLabel: 'Agotado',
      benefitsTitle: 'Beneficios',
      quantityLabel: 'Cantidad',
      quantityDecrease: 'Restar uno',
      quantityIncrease: 'Sumar uno',
      mobileBar: 'compact',
      imageZoom: true,
      zoomInLabel: 'Ampliar foto',
      zoomOutLabel: 'Reducir foto',
      photoButtonLabel: 'Ver foto {n} de {total}',
    },
    collection: {
      breadcrumbLabel: 'Ruta de navegación',
      categoriesLabel: 'Categorías',
    },
    search: {
      breadcrumbLabel: 'Ruta de navegación',
    },
    info: {
      breadcrumbLabel: 'Ruta de navegación',
    },
  },
} as const;

/** The name of a small photo's button, for a file without it and for content parsed before the field existed. */
export const PHOTO_BUTTON_LABEL = TEXT_DEFAULTS.pages.product.photoButtonLabel;
