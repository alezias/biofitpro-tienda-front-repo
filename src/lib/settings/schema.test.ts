import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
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
    phone: '593986424406',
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
    contactTemplate: '¡Hola BioFitPro! Soy {name} ({phone}). {message}',
    offersTemplate:
      '¡Hola BioFitPro! Quiero recibir ofertas y combos en este número: {phone}',
    footer: '¡Gracias!',
    missingPhoneMessage:
      'El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.',
  }),
  site: () => ({
    kind: 'site',
    name: 'BioFitPro',
    defaultTitle: 'BioFitPro EC — Tienda en línea',
    defaultDescription:
      'Nutrición deportiva y bienestar con la frescura del verde. Pide por WhatsApp desde Quito, Ecuador.',
    shareImageAlt: 'Logotipo de BioFitPro en Quito',
    newTabHint: '(se abre en una pestaña nueva)',
  }),
  announcement: () => ({
    kind: 'announcement',
    text: 'Envío *GRATIS* en compras desde {threshold} · Entrega el mismo día en Quito',
    phoneText: 'Envío *GRATIS* desde {threshold} · Mismo día en Quito',
  }),
  header: () => ({
    kind: 'header',
    nav: {
      home: 'Inicio',
      shop: 'Tienda',
      combos: 'Combos',
      about: 'Nosotros',
      contact: 'Contacto',
    },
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
    help: {
      faq: 'Preguntas frecuentes',
      payment: 'Medios de pago',
      shipping: 'Envíos',
      about: 'Nosotros',
    },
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
    ariaDecrease: 'Reducir cantidad',
    ariaIncrease: 'Aumentar cantidad',
    emptyLine1: 'Tu carrito está vacío.',
    emptyLine2: 'Envío gratis desde {threshold}.',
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
    ordersHeading: 'Pedidos anteriores',
    orderStatusLabel: 'Consultar pedido',
    ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
    moreOrdersLabel: 'Ver {count} más',
    fewerOrdersLabel: 'Ver menos',
  }),
  'product-card': () => ({
    kind: 'product-card',
    addLabel: 'Agregar',
    chooseLabel: 'Ver',
    ariaAdd: 'Agregar {title} al carrito',
    ariaChoose: 'Elegir opciones de {title}',
    ariaSoldOut: '{title}: agotado',
    fromLabel: 'Desde',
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
    },
  }),
  search: () => ({
    kind: 'search',
    openLabel: 'Buscar productos',
    closeLabel: 'Cerrar búsqueda',
    inputLabel: 'Buscar productos',
    placeholder: 'Buscar producto o marca',
    escHint: 'Esc',
    clearLabel: 'Borrar búsqueda',
    resultsLabel: 'Resultados de la búsqueda',
    popularLabel: 'Populares',
    categoriesLabel: 'Categorías',
    popular: ['proteína', 'creatina'],
    emptyText: 'No encontramos resultados para «{q}». Prueba con otra palabra.',
    resultCount: { one: '{n} resultado', many: '{n} resultados' },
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
    const optional: Partial<Record<SettingsKind, string[]>> = {
      announcement: ['phoneText'],
      analytics: ['ga4Id', 'metaPixelId', 'tiktokPixelId', 'consentRequired'],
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

  it.each([
    ['site', 'name'],
    ['site', 'newTabHint'],
    ['cart', 'checkoutLabel'],
    ['product-card', 'ariaAdd'],
    ['header', 'skipLabel'],
    ['announcement', 'text'],
    ['search', 'emptyText'],
  ] as const)('refuses an empty %s text (%s)', (kind, key) => {
    const data = { ...fixtures[kind](), [key]: '' };
    expect(settingsSchema().safeParse(data).success).toBe(false);
  });

  it('refuses an empty label of the header menu', () => {
    const header = fixtures.header();
    const data = { ...header, nav: { ...header.nav, shop: '' } };
    expect(settingsSchema().safeParse(data).success).toBe(false);
  });

  it.each([
    'sentTitle',
    'sentSummaryMore',
    'sentBody',
    'sentReopenLabel',
    'sentRestoreLabel',
    'ordersHeading',
    'orderStatusLabel',
    'ariaOrderStatus',
    'moreOrdersLabel',
    'fewerOrdersLabel',
    'unitPriceLabel',
  ])('requires a cart %s that is not empty', (key) => {
    expect(
      settingsSchema().safeParse({ ...fixtures.cart(), [key]: '' }).success,
    ).toBe(false);
    expect(
      settingsSchema().safeParse(without(fixtures.cart(), key)).success,
    ).toBe(false);
  });

  it.each(['clearLabel', 'ariaClear'])('refuses an empty cart %s', (key) => {
    expect(
      settingsSchema().safeParse({ ...fixtures.cart(), [key]: '' }).success,
    ).toBe(false);
  });
});

describe('cart switches', () => {
  it.each(['showSubtotal', 'showPaymentNote'])(
    'accepts %s as true or false',
    (key) => {
      for (const value of [true, false]) {
        expect(
          settingsSchema().safeParse({ ...fixtures.cart(), [key]: value })
            .success,
        ).toBe(true);
      }
    },
  );

  it.each(['showSubtotal', 'showPaymentNote'])(
    'requires %s, as a yes/no value',
    (key) => {
      expect(
        settingsSchema().safeParse(without(fixtures.cart(), key)).success,
      ).toBe(false);
      for (const value of ['true', 'sí', 1, null, '']) {
        expect(
          settingsSchema().safeParse({ ...fixtures.cart(), [key]: value })
            .success,
        ).toBe(false);
      }
    },
  );
});

describe('storeSettingsSchema branch', () => {
  it('refuses a threshold written as text', () => {
    expect(
      settingsSchema().safeParse({
        ...fixtures.store(),
        freeShippingThreshold: '30',
      }).success,
    ).toBe(false);
  });

  it.each([
    [
      'instagram',
      { ...fixtures.store().instagram, url: 'http://www.instagram.com/x/' },
    ],
    ['tiktok', { ...fixtures.store().tiktok, url: 'javascript:alert(1)' }],
  ])('refuses a %s link that is not https', (key, value) => {
    expect(
      settingsSchema().safeParse({ ...fixtures.store(), [key]: value }).success,
    ).toBe(false);
  });

  it.each(['linktree', 'mapEmbedUrl'])(
    'refuses an http or script %s',
    (key) => {
      for (const bad of ['http://example.com/', 'javascript:alert(1)']) {
        expect(
          settingsSchema().safeParse({ ...fixtures.store(), [key]: bad })
            .success,
        ).toBe(false);
      }
    },
  );

  it('refuses a link that is not a URL', () => {
    expect(
      settingsSchema().safeParse({ ...fixtures.store(), linktree: 'linktr.ee' })
        .success,
    ).toBe(false);
  });
});

describe('analyticsSchema branch', () => {
  it('accepts a file with only its kind: every service is off', () => {
    expect(settingsSchema().safeParse({ kind: 'analytics' }).success).toBe(
      true,
    );
  });

  it('turns consent off when the file does not say', () => {
    expect(settingsSchema().parse({ kind: 'analytics' })).toEqual({
      kind: 'analytics',
      consentRequired: false,
    });
  });

  it.each(['ga4Id', 'metaPixelId', 'tiktokPixelId'])(
    'accepts an empty %s, as a cleared form field leaves',
    (key) => {
      expect(
        settingsSchema().safeParse({ kind: 'analytics', [key]: '' }).success,
      ).toBe(true);
    },
  );

  it.each([
    ['ga4Id', 'G-ABC123XYZ9', true],
    ['ga4Id', 'G-ABC12', false],
    ['ga4Id', 'g-abc123xyz9', false],
    ['ga4Id', 'UA-12345-1', false],
    ['ga4Id', 'G-ABC123XYZ9\n', false],
    ['ga4Id', "G-ABC123XYZ9'+alert(1)+'", false],
    ['metaPixelId', '123456789012345', true],
    ['metaPixelId', '123456789', false],
    ['metaPixelId', '123456789012345678901', false],
    ['metaPixelId', '12345678901234a', false],
    ['tiktokPixelId', 'ABCDEFGHIJ1234567890', true],
    ['tiktokPixelId', 'ABCDEFGHI', false],
    ['tiktokPixelId', 'abcdefghij1234567890', false],
    ['tiktokPixelId', 'ABCDEFGHIJ12345678"x', false],
  ])('checks the format of %s %j: accepted %s', (key, value, accepted) => {
    expect(
      settingsSchema().safeParse({ kind: 'analytics', [key]: value }).success,
    ).toBe(accepted);
  });

  it.each(['true', 1, null])('refuses consentRequired %j', (value) => {
    expect(
      settingsSchema().safeParse({ kind: 'analytics', consentRequired: value })
        .success,
    ).toBe(false);
  });
});

describe('search-engine verification tokens of the site group', () => {
  const site = () => fixtures.site();

  it.each(['googleSiteVerification', 'bingSiteVerification'])(
    'accepts %s missing, empty, or a plain token',
    (key) => {
      expect(settingsSchema().safeParse(site()).success).toBe(true);
      expect(settingsSchema().safeParse({ ...site(), [key]: '' }).success).toBe(
        true,
      );
      expect(
        settingsSchema().safeParse({ ...site(), [key]: 'aB-3_x.9=' }).success,
      ).toBe(true);
    },
  );

  it.each(['googleSiteVerification', 'bingSiteVerification'])(
    'refuses %s with spaces, quotes, angle brackets or a line break',
    (key) => {
      for (const value of [
        'two words',
        'a"b',
        "a'b",
        '<meta name="x" content="y">',
        'a>b',
        'abc\n',
        ' abc',
        42,
      ])
        expect(
          settingsSchema().safeParse({ ...site(), [key]: value }).success,
        ).toBe(false);
    },
  );
});

describe('reviewUrl of the store group', () => {
  const store = () => fixtures.store();

  it.each([undefined, '', 'https://g.page/r/abc/review'])(
    'accepts %j',
    (reviewUrl) => {
      expect(
        settingsSchema().safeParse({ ...store(), reviewUrl }).success,
      ).toBe(true);
    },
  );

  it.each([
    'http://g.page/r/abc/review',
    'g.page/r/abc',
    'javascript:alert(1)',
  ])('refuses %j', (reviewUrl) => {
    expect(settingsSchema().safeParse({ ...store(), reviewUrl }).success).toBe(
      false,
    );
  });
});

describe('phoneSchema', () => {
  it('accepts a number of digits only, country code first', () => {
    expect(phoneSchema.safeParse('593986424406').success).toBe(true);
  });

  it.each([
    ['+593986424406', 'a plus sign'],
    ['593 986 424 406', 'spaces'],
    ['593-986-424-406', 'dashes'],
    ['593986424406\n', 'a trailing newline'],
    ['', 'nothing'],
  ])('refuses %j (%s)', (phone) => {
    expect(phoneSchema.safeParse(phone).success).toBe(false);
  });

  it.each([
    [7, false],
    [8, true],
    [15, true],
    [16, false],
  ])('a phone of %i digits is accepted: %s', (digits, accepted) => {
    expect(phoneSchema.safeParse('1'.repeat(digits)).success).toBe(accepted);
  });
});

describe('whatsappSchema branch', () => {
  it('accepts an empty footer, the one text that may be empty', () => {
    expect(
      settingsSchema().safeParse({ ...fixtures.whatsapp(), footer: '' })
        .success,
    ).toBe(true);
  });

  it('accepts an empty order reference template, which leaves the line out', () => {
    expect(
      settingsSchema().safeParse({
        ...fixtures.whatsapp(),
        orderRefTemplate: '',
      }).success,
    ).toBe(true);
  });

  it('requires a status template that is not empty', () => {
    expect(
      settingsSchema().safeParse({
        ...fixtures.whatsapp(),
        orderStatusTemplate: '',
      }).success,
    ).toBe(false);
    expect(
      settingsSchema().safeParse(
        without(fixtures.whatsapp(), 'orderStatusTemplate'),
      ).success,
    ).toBe(false);
  });

  it('accepts an empty status detail heading, which leaves the line out, but requires the key', () => {
    expect(
      settingsSchema().safeParse({
        ...fixtures.whatsapp(),
        orderStatusDetailHeading: '',
      }).success,
    ).toBe(true);
    expect(
      settingsSchema().safeParse(
        without(fixtures.whatsapp(), 'orderStatusDetailHeading'),
      ).success,
    ).toBe(false);
  });

  it('requires the order reference template', () => {
    expect(
      settingsSchema().safeParse(
        without(fixtures.whatsapp(), 'orderRefTemplate'),
      ).success,
    ).toBe(false);
  });

  it('refuses an empty header', () => {
    expect(
      settingsSchema().safeParse({ ...fixtures.whatsapp(), header: '' })
        .success,
    ).toBe(false);
  });

  it('refuses a phone with a plus sign', () => {
    expect(
      settingsSchema().safeParse({
        ...fixtures.whatsapp(),
        phone: '+593986424406',
      }).success,
    ).toBe(false);
  });
});

describe('searchSchema branch', () => {
  const searchFile = fileURLToPath(
    new URL('../../content/settings/search.yaml', import.meta.url),
  );

  it('parses the real search.yaml file', () => {
    const result = settingsSchema().safeParse(
      load(readFileSync(searchFile, 'utf8')),
    );
    expect(result.success).toBe(true);
    expect(result.success && result.data.kind).toBe('search');
  });

  it.each(Array.from({ length: 9 }, (_, count) => count))(
    'accepts a list of %i popular terms, up to the limit of 8',
    (count) => {
      const popular = Array.from({ length: count }, (_, i) => `término ${i}`);
      expect(
        settingsSchema().safeParse({ ...fixtures.search(), popular }).success,
      ).toBe(true);
    },
  );

  it('refuses 9 popular terms, one past the limit', () => {
    const popular = Array.from({ length: 9 }, (_, i) => `término ${i}`);
    expect(
      settingsSchema().safeParse({ ...fixtures.search(), popular }).success,
    ).toBe(false);
  });

  it.each(['', '   '])(
    'refuses a popular term that is empty or blank (%j)',
    (term) => {
      expect(
        settingsSchema().safeParse({
          ...fixtures.search(),
          popular: ['proteína', term],
        }).success,
      ).toBe(false);
    },
  );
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
    for (const placeholder of ['{store}', '{name}', '{phone}', '{message}']) {
      expect(help.contactTemplate).toContain(placeholder);
    }
    expect(help.header).toContain('Conserva {store}');
    expect(help.orderRefTemplate).toContain('Conserva {ref}');
    for (const placeholder of ['{store}', '{ref}', '{date}', '{time}']) {
      expect(help.orderStatusTemplate).toContain(placeholder);
    }
  });
});

describe('footerSchema shop-all label', () => {
  it('refuses a footer without the shop-all label', () => {
    const footer: Record<string, unknown> = { ...fixtures.footer() };
    delete footer.shopAllLabel;
    expect(settingsSchema().safeParse(footer).success).toBe(false);
  });

  it('refuses an empty shop-all label', () => {
    expect(
      settingsSchema().safeParse({ ...fixtures.footer(), shopAllLabel: '' })
        .success,
    ).toBe(false);
  });
});
