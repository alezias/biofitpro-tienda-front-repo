import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../pages/shared';
import {
  phoneSchema,
  type Settings,
  type SettingsKind,
  settingsSchema,
} from './schema';

/** One valid file per settings group, typed by the schema, so a fixture that drifts fails typecheck. */
const fixtures: { [K in SettingsKind]: () => Settings<K> } = {
  store: () => ({
    kind: 'store',
    city: 'Quito, Ecuador',
    phone: '593986424406',
    address: 'Sector San Carlos, Flavio Alfaro y Pedro de Alvarado, esquina',
    hours: 'Lunes a viernes, 9:00 a 17:00',
    tiktok: {
      handle: '@biofitpro.ec',
      url: 'https://www.tiktok.com/@biofitpro.ec',
    },
    instagram: {
      handle: '@biofitproec',
      url: 'https://www.instagram.com/biofitproec/',
    },
    linktree: 'https://linktr.ee/biofitproec',
    freeShippingThreshold: 30,
    cardSurchargePct: 6,
    healthDisclaimer:
      'Estos productos no son medicamentos ni reemplazan una alimentación equilibrada. Consulta a tu médico.',
    mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m14!2m2',
  }),
  whatsapp: () => ({
    kind: 'whatsapp',
    phone: '',
    header: '¡Hola BioFitPro! Quiero hacer este pedido:',
    orderRefTemplate: 'Pedido: {ref}',
    orderStatusTemplate:
      '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
    orderStatusDetailHeading: 'Detalle del pedido:',
    greetingTemplate: '¡Hola BioFitPro! Quiero hacer un pedido.',
    lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
    lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
    totalTemplate: 'Total: {total}',
    shippingFreeNote: 'Envío: gratis (compra desde {threshold})',
    shippingPendingNote: 'Envío: se confirma por WhatsApp',
    contactTemplate: '¡Hola BioFitPro! Soy {name}. {message}',
    contactTemplateNoName: '¡Hola BioFitPro! {message}',
    offersTemplate:
      '¡Hola BioFitPro! Quiero recibir ofertas y combos por WhatsApp.',
    footer: '¡Gracias!',
    missingPhoneMessage:
      'El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.',
  }),
  site: () => ({
    kind: 'site',
    name: 'BioFitPro',
    titleSeparator: '—',
    defaultTitle: 'BioFitPro EC — Tienda en línea',
    defaultDescription:
      'Nutrición deportiva y bienestar con la frescura del verde. Pide por WhatsApp desde {city}.',
    shareImageAlt: 'Logotipo de BioFitPro en {city}',
    newTabHint: '(se abre en una pestaña nueva)',
  }),
  announcement: () => ({
    kind: 'announcement',
    text: 'Envío *GRATIS* en compras desde {threshold} · Entrega el mismo día en Quito',
    phoneText: 'Envío *GRATIS* desde {threshold} · Mismo día en Quito',
    show: true,
  }),
  header: () => ({
    kind: 'header',
    nav: [
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Combos', href: '/tienda/combos/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Contacto', href: '/contacto/' },
    ],
    whatsappLabel: 'WhatsApp',
    skipLabel: 'Saltar al contenido',
    aria: {
      logo: 'BioFitPro, ir al inicio',
      nav: 'Principal',
      cart: 'Abrir carrito',
      menu: 'Abrir menú',
    },
    theme: { toLight: 'Activar modo claro', toDark: 'Activar modo oscuro' },
  }),
  footer: () => ({
    kind: 'footer',
    tagline: 'Nutrición deportiva y bienestar.',
    whatsappButton: 'Pedir por WhatsApp',
    shopTitle: 'Tienda',
    shopAllLabel: 'Ver toda la tienda',
    helpTitle: 'Ayuda',
    help: [
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#faq-envios' },
      { label: 'Nosotros', href: '/nosotros/' },
    ],
    contactTitle: 'Contacto',
    whatsappLabel: 'WhatsApp',
    instagramLabel: 'Instagram',
    tiktokLabel: 'TikTok',
    legalLine: '© {year} BioFitPro EC. Precios en USD.',
  }),
  'nav-drawer': () => ({
    kind: 'nav-drawer',
    ariaDrawer: 'Navegación',
    ariaNav: 'Principal',
    ariaClose: 'Cerrar menú',
    cartLabel: 'Carrito',
  }),
  cart: () => ({
    kind: 'cart',
    title: 'Tu carrito',
    ariaDrawer: 'Carrito de compras',
    clearLabel: 'Vaciar',
    ariaClear: 'Vaciar carrito',
    ariaClose: 'Cerrar carrito',
    ariaRemove: 'Quitar {title} del carrito',
    ariaDecrease: 'Reducir cantidad de {title}',
    ariaIncrease: 'Aumentar cantidad de {title}',
    undoRemoved: 'Se quitó {title}',
    undoCleared: 'Se vació el carrito',
    undoLabel: 'Deshacer',
    priceChanged: 'Cambió el precio: {title} ahora cuesta {price}',
    itemRemoved: 'Se quitó {title}: ya no está disponible',
    emptyLine1: 'Tu carrito está vacío',
    emptyLine2: 'Envío gratis desde {threshold}',
    emptyButtonLabel: 'Ver productos',
    freeShippingDone: '¡Genial! Tu envío es gratis',
    freeShippingRemaining: 'Faltan {remaining} para envío gratis',
    unitPriceLabel: '{price} c/u',
    showSubtotal: false,
    showPaymentNote: true,
    subtotalLabel: 'Subtotal',
    shippingLabel: 'Envío',
    shippingFreeValue: 'Gratis',
    shippingPendingValue: 'Se confirma por WhatsApp',
    totalLabel: 'Total',
    checkoutLabel: 'Enviar pedido por WhatsApp',
    continueLabel: 'Seguir comprando',
    paymentNote:
      'Pago en efectivo, transferencia o tarjeta ({surcharge}% adicional).',
    checkoutPreparing: 'Preparando pedido…',
    checkoutFailedPrefix: 'No se pudo completar el pedido: ',
    checkoutUnavailable: 'El pedido no está disponible en este momento.',
    sentTitle: 'Pedido enviado a WhatsApp',
    sentSummaryMore: 'y {count} más',
    sentBody: 'Por WhatsApp te confirmamos stock, envío y pago.',
    sentReopenLabel: 'Abrir WhatsApp de nuevo',
    sentRestoreLabel: '¿No lo enviaste? Recuperar mi carrito',
    ordersHeading: 'Pedidos anteriores ({count})',
    orderStatusLabel: 'Consultar pedido',
    ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
  }),
  'product-card': () => ({
    kind: 'product-card',
    addLabel: 'Agregar',
    chooseFlavorLabel: 'Elegir sabor',
    chooseOptionLabel: 'Elegir opción',
    chooseShortLabel: 'Elegir',
    ariaAdd: 'Agregar {title} al carrito',
    ariaChoose: 'Elegir opciones de {title}',
    ariaSoldOut: '{title}: agotado',
    fromLabel: 'Desde',
    brandFallback: '{store}',
    badges: {
      combo: 'Combo',
      oferta: 'Oferta',
      envio: 'Envío gratis',
      agotado: 'Agotado',
    },
    counts: {
      flavor: { one: '{n} sabor', many: '{n} sabores' },
      option: { one: '{n} opción', many: '{n} opciones' },
      product: { one: '{n} producto', many: '{n} productos' },
      more: '+{n}',
    },
  }),
  search: () => ({
    kind: 'search',
    openLabel: 'Buscar productos',
    closeLabel: 'Cerrar búsqueda',
    inputLabel: 'Buscar productos',
    placeholder: 'Buscar producto o marca',
    escHint: 'Esc',
    ariaClear: 'Borrar búsqueda',
    resultsLabel: 'Resultados de la búsqueda',
    popularLabel: 'Populares',
    categoriesLabel: 'Categorías',
    popular: ['proteína', 'creatina'],
    emptyText: 'No encontramos resultados para «{q}». Prueba con otra palabra.',
    resultCount: { one: '{n} resultado', many: '{n} resultados' },
    viewAllBaseLabel: 'Ver todos los resultados',
    viewAllLabel: 'Ver todos los resultados ({n})',
    minCharsHint: 'Escribe al menos {min} letras',
  }),
  analytics: () => ({
    kind: 'analytics',
    ga4Id: 'G-ABC123XYZ9',
    metaPixelId: '123456789012345',
    tiktokPixelId: 'ABCDEFGHIJ1234567890',
    consentRequired: false,
  }),
};

const kinds = Object.keys(fixtures) as SettingsKind[];

/** A copy of a file without one key, as a file that lacks it would parse. */
function without(data: object, key: string): object {
  return Object.fromEntries(Object.entries(data).filter(([k]) => k !== key));
}

describe('settingsSchema, one branch per group', () => {
  it.each(kinds)('accepts a valid %s file', (kind) => {
    expect(settingsSchema().safeParse(fixtures[kind]()).success).toBe(true);
  });

  it.each(kinds)('refuses a %s file that lacks any one of its keys', (kind) => {
    const data = fixtures[kind]();
    const accepted = Object.keys(data).filter(
      (key) => settingsSchema().safeParse(without(data, key)).success,
    );
    // The texts with a default in src/lib/content-defaults.ts may be left out.
    const optional: Partial<Record<SettingsKind, string[]>> = {
      header: ['skipLabel', 'aria', 'theme'],
      'nav-drawer': ['ariaDrawer', 'ariaNav', 'ariaClose'],
      search: [
        'openLabel',
        'closeLabel',
        'inputLabel',
        'escHint',
        'ariaClear',
        'resultsLabel',
        'viewAllBaseLabel',
      ],
      site: ['titleSeparator', 'newTabHint'],
      store: [
        'address',
        'hours',
        'tiktok',
        'instagram',
        'linktree',
        'freeShippingThreshold',
        'cardSurchargePct',
        'healthDisclaimer',
        'mapEmbedUrl',
      ],
      footer: ['help'],
      whatsapp: [
        'phone',
        'orderRefTemplate',
        'lineTemplate',
        'lineTemplateNoVariant',
        'totalTemplate',
        'missingPhoneMessage',
      ],
      announcement: ['phoneText', 'show'],
      analytics: ['ga4Id', 'metaPixelId', 'tiktokPixelId', 'consentRequired'],
      'product-card': ['ariaAdd', 'ariaChoose', 'ariaSoldOut', 'brandFallback'],
      cart: [
        'ariaDrawer',
        'ariaClear',
        'ariaClose',
        'ariaRemove',
        'ariaDecrease',
        'ariaIncrease',
        'undoRemoved',
        'undoCleared',
        'undoLabel',
        'priceChanged',
        'itemRemoved',
        'checkoutPreparing',
        'checkoutFailedPrefix',
        'checkoutUnavailable',
        'ariaOrderStatus',
      ],
    };
    expect(accepted).toEqual(optional[kind] ?? []);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('accepts an announcement whose phone text is %s', (_, phoneText) => {
    const data = { ...fixtures.announcement(), phoneText };
    expect(settingsSchema().safeParse(data).success).toBe(true);
  });

  it('refuses a file whose kind is not a settings group', () => {
    expect(
      settingsSchema().safeParse({ ...fixtures.site(), kind: 'sitio' }).success,
    ).toBe(false);
  });

  it('refuses a file without a kind', () => {
    expect(
      settingsSchema().safeParse(without(fixtures.cart(), 'kind')).success,
    ).toBe(false);
  });
});

describe('phoneSchema', () => {
  it('accepts a number of digits only, country code first', () => {
    expect(phoneSchema('es').safeParse('593986424406').success).toBe(true);
  });

  it.each([
    ['+593986424406', 'a plus sign'],
    ['593 986 424 406', 'spaces'],
    ['593-986-424-406', 'dashes'],
    ['593986424406\n', 'a trailing newline'],
    ['0986424406', 'a local number with no country code'],
    ['', 'nothing'],
  ])('refuses %j (%s)', (phone) => {
    expect(phoneSchema('es').safeParse(phone).success).toBe(false);
  });

  it.each([
    [7, false],
    [8, true],
    [15, true],
    [16, false],
  ])('a phone of %i digits is accepted: %s', (digits, accepted) => {
    expect(phoneSchema('es').safeParse('1'.repeat(digits)).success).toBe(
      accepted,
    );
  });

  it('says a missing or empty phone is required, and a wrong one in the language asked for', () => {
    const problem = (phone: string | undefined, language: 'es' | 'en') =>
      phoneSchema(language).safeParse(phone).error?.issues[0]?.message;
    expect(problem(undefined, 'es')).toBe(
      'Este campo es obligatorio: escribe un valor.',
    );
    expect(problem('', 'en')).toBe('This field is required: enter a value.');
    expect(problem('+593', 'en')).toBe(
      'Use digits only, country code first (593…, not 09…), 8 to 15 digits.',
    );
  });
});

/** Every help text of a JSON Schema, in document order. */
function helpTexts(node: unknown): string[] {
  if (typeof node !== 'object' || node === null) return [];
  return Object.entries(node).flatMap(([key, value]) =>
    key === 'description' && typeof value === 'string'
      ? [value]
      : helpTexts(value),
  );
}

describe('every field has a label and help', () => {
  it.each([
    ['es', true],
    ['en', false],
  ] as const)(
    'gives each field of each group its %s help, and a label when one is required',
    (language, requireTitle) => {
      const missing = settingsSchema(language)
        .options.map((group) => [
          group.shape.kind.value,
          undescribedFields(group, requireTitle),
        ])
        .filter(([, paths]) => paths.length > 0);
      expect(missing).toEqual([]);
    },
  );

  it('reads the whole union at once, branch by branch', () => {
    expect(undescribedFields(settingsSchema())).toEqual([]);
    expect(undescribedFields(settingsSchema('en'), false)).toEqual([]);
  });

  it('is Spanish when no language is given', () => {
    expect(z.toJSONSchema(settingsSchema())).toEqual(
      z.toJSONSchema(settingsSchema('es')),
    );
  });

  it('carries the Spanish label and help of a field in the generated JSON Schema by default', () => {
    const json = z.toJSONSchema(settingsSchema()) as {
      oneOf: {
        properties: Record<string, { title?: string; description?: string }>;
      }[];
    };
    const whatsapp = json.oneOf.find(
      (group) => 'greetingTemplate' in group.properties,
    );
    expect(whatsapp?.properties.greetingTemplate).toMatchObject({
      title: 'Saludo del botón de inicio',
      description:
        'Texto con el que abre el botón de WhatsApp de la página de inicio. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
    });
  });

  it('carries the English help, and no label, with the English switch', () => {
    const json = z.toJSONSchema(settingsSchema('en')) as {
      oneOf: { properties: Record<string, object> }[];
    };
    const whatsapp = json.oneOf.find(
      (group) => 'greetingTemplate' in group.properties,
    );
    expect(whatsapp?.properties.greetingTemplate).toEqual({
      type: 'string',
      minLength: 1,
      description:
        'Opening text of the WhatsApp button on the home page. Placeholder: {store}, the store name.',
    });
  });

  it('gives different help in each language, field by field', () => {
    const [es, en] = ['es', 'en'].map((language) =>
      helpTexts(z.toJSONSchema(settingsSchema(language as 'es' | 'en'))),
    );
    expect(es?.length).toBeGreaterThan(100);
    expect(es?.length).toBe(en?.length);
    es?.forEach((help, index) => {
      expect(help, `help ${index + 1}`).not.toBe(en?.[index]);
    });
  });

  it('names every placeholder of the WhatsApp templates in the Spanish help and says it stays', () => {
    const [, whatsapp] = settingsSchema().options;
    expect(whatsapp.shape.kind.value).toBe('whatsapp');
    const help = {
      lineTemplate: whatsapp.shape.lineTemplate.meta()?.description ?? '',
      contactTemplate: whatsapp.shape.contactTemplate.meta()?.description ?? '',
      contactTemplateNoName:
        whatsapp.shape.contactTemplateNoName.meta()?.description ?? '',
      offersTemplate: whatsapp.shape.offersTemplate.meta()?.description ?? '',
      header: whatsapp.shape.header.meta()?.description ?? '',
      orderRefTemplate:
        whatsapp.shape.orderRefTemplate.meta()?.description ?? '',
      orderStatusTemplate:
        whatsapp.shape.orderStatusTemplate.meta()?.description ?? '',
    };

    for (const placeholder of [
      '{qty}',
      '{title}',
      '{variant}',
      '{sku}',
      '{unitPrice}',
      '{lineTotal}',
    ]) {
      expect(help.lineTemplate).toContain(placeholder);
    }
    expect(help.lineTemplate).toContain('Conserva');
    for (const placeholder of ['{store}', '{name}', '{message}']) {
      expect(help.contactTemplate).toContain(placeholder);
    }
    for (const placeholder of ['{store}', '{message}']) {
      expect(help.contactTemplateNoName).toContain(placeholder);
    }
    expect(help.contactTemplateNoName).not.toContain('{name}');
    expect(help.offersTemplate).toContain('{store}');
    for (const text of Object.values(help)) {
      expect(text).not.toContain('{phone}');
    }
    expect(help.header).toContain('Conserva {store}');
    expect(help.orderRefTemplate).toContain('Conserva {ref}');
    for (const placeholder of ['{store}', '{ref}', '{date}', '{time}']) {
      expect(help.orderStatusTemplate).toContain(placeholder);
    }
  });
});
