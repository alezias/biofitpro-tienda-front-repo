import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedWhatsApp, Settings } from './schema';

const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getEntry }));

const {
  fillStore,
  getAnalytics,
  getSettings,
  getStore,
  getStoreValues,
  getWhatsApp,
  valuesOf,
  whatsappForBrowser,
} = await import('./index');

beforeEach(() => getEntry.mockReset());

const makeWhatsApp = (): Settings<'whatsapp'> => ({
  kind: 'whatsapp',
  phone: '593999999999',
  header: 'Hola:',
  orderRefTemplate: 'Pedido: {ref}',
  orderStatusTemplate:
    '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
  orderStatusDetailHeading: 'Detalle del pedido:',
  greetingTemplate: 'Hola, quiero un pedido.',
  lineTemplate: '- {qty} × {title}',
  lineTemplateNoVariant: '- {qty} × {title}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío: gratis',
  shippingPendingNote: 'Envío: pendiente',
  contactTemplate: 'Soy {name}. {message}',
  contactTemplateNoName: '{message}',
  offersTemplate: 'Ofertas',
  footer: '¡Gracias!',
  missingPhoneMessage: 'Sin número.',
});

const makeResolved = (): ResolvedWhatsApp => ({
  ...makeWhatsApp(),
  phone: '593999999999',
});

const makeStore = (): Settings<'store'> => ({
  kind: 'store',
  city: 'Quito, Ecuador',
  phone: '593986424406',
  address: 'Dirección',
  hours: 'Lunes a viernes',
  tiktok: { handle: '@x', url: 'https://www.tiktok.com/@x' },
  instagram: { handle: '@y', url: 'https://www.instagram.com/y/' },
  linktree: 'https://linktr.ee/z',
  freeShippingThreshold: 30,
  cardSurchargePct: 6,
  healthDisclaimer: 'Aviso.',
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1',
});

const makeSite = (): Settings<'site'> => ({
  kind: 'site',
  name: 'BioFitPro',
  titleSeparator: '—',
  defaultTitle: 'BioFitPro EC',
  defaultDescription: 'Tienda en línea.',
  shareImageAlt: 'Logotipo de BioFitPro',
  newTabHint: '(se abre en una pestaña nueva)',
});

describe('getAnalytics', () => {
  it('returns the file when there is one', async () => {
    const data = {
      kind: 'analytics',
      ga4Id: 'G-ABC123XYZ9',
      consentRequired: true,
    };
    getEntry.mockResolvedValue({ data });
    expect(await getAnalytics()).toEqual(data);
    expect(getEntry).toHaveBeenCalledWith('settings', 'analytics');
  });

  it('gives the layer-off defaults when the file is missing, instead of throwing', async () => {
    getEntry.mockResolvedValue(undefined);
    expect(await getAnalytics()).toEqual({
      kind: 'analytics',
      consentRequired: false,
    });
  });

  it('gives the defaults for an entry of another group', async () => {
    getEntry.mockResolvedValue({ data: { ...makeSite() } });
    expect(await getAnalytics()).toEqual({
      kind: 'analytics',
      consentRequired: false,
    });
  });
});

describe('getSettings', () => {
  it('returns the data of the file of that group', async () => {
    getEntry.mockResolvedValue({ data: makeSite() });
    expect(await getSettings('site')).toEqual(makeSite());
    expect(getEntry).toHaveBeenCalledWith('settings', 'site');
  });

  it('names the missing file', async () => {
    getEntry.mockResolvedValue(undefined);
    await expect(getSettings('site')).rejects.toThrow(
      'Missing settings: src/content/settings/site.yaml',
    );
  });

  it('rejects a file whose kind is another group', async () => {
    getEntry.mockResolvedValue({ data: { ...makeSite(), kind: 'cart' } });
    await expect(getSettings('site')).rejects.toThrow(
      'src/content/settings/site.yaml has kind "cart"; it must be "site".',
    );
  });
});

describe('the shorthands', () => {
  it('read the store file', async () => {
    getEntry.mockResolvedValueOnce({ data: makeStore() });
    expect(await getStore()).toEqual(makeStore());
    expect(getEntry.mock.calls).toEqual([['settings', 'store']]);
  });
});

describe('getWhatsApp', () => {
  const mockFiles = (
    whatsapp: Settings<'whatsapp'>,
    name = 'BioFitPro',
    store = makeStore(),
  ) => {
    getEntry.mockImplementation(async (_collection: string, id: string) =>
      id === 'whatsapp'
        ? { data: whatsapp }
        : id === 'store'
          ? { data: store }
          : { data: { ...makeSite(), name } },
    );
  };

  it('returns the file as it is when no text names the store', async () => {
    mockFiles(makeWhatsApp());
    expect(await getWhatsApp()).toEqual(makeWhatsApp());
    expect(getEntry.mock.calls).toEqual([
      ['settings', 'whatsapp'],
      ['settings', 'site'],
      ['settings', 'store'],
    ]);
  });

  it('gives the test number on a preview of a branch, and the store number on the live site', async () => {
    mockFiles(makeWhatsApp(), 'BioFitPro', {
      ...makeStore(),
      phone: '593200000001',
    });
    vi.stubEnv('WORKERS_CI_BRANCH', 'staging');
    expect((await getWhatsApp()).phone).toBe('593986424406');
    vi.stubEnv('WORKERS_CI_BRANCH', 'main');
    expect((await getWhatsApp()).phone).toBe('593999999999');
    vi.unstubAllEnvs();
  });

  it('sends the CMS preview to the test number of the settings, with no branch named', async () => {
    mockFiles({ ...makeWhatsApp(), testPhone: '593977777777' });
    vi.stubEnv('WORKERS_CI_BRANCH', '');
    vi.stubEnv('CMS_PREVIEW', 'true');
    const whatsapp = await getWhatsApp();
    expect(whatsapp.phone).toBe('593977777777');
    expect(whatsapp).not.toHaveProperty('testPhone');
    vi.unstubAllEnvs();
  });

  it.each([
    ['the live site, even with the CMS preview on', 'main', 'true'],
    ['a local build', '', ''],
  ])('never reads the test number on %s', async (_, branch, cmsPreview) => {
    mockFiles({ ...makeWhatsApp(), testPhone: '593977777777' }, 'BioFitPro', {
      ...makeStore(),
      phone: '593200000001',
    });
    vi.stubEnv('WORKERS_CI_BRANCH', branch);
    vi.stubEnv('CMS_PREVIEW', cmsPreview);
    const whatsapp = await getWhatsApp();
    expect(whatsapp.phone).toBe('593999999999');
    expect(whatsapp).not.toHaveProperty('testPhone');
    vi.unstubAllEnvs();
  });

  it('stops the live site when the store phone is the test number, even when the WhatsApp settings name another', async () => {
    mockFiles(makeWhatsApp(), 'BioFitPro', {
      ...makeStore(),
      phone: '593986424406',
    });
    vi.stubEnv('WORKERS_CI_BRANCH', 'main');
    await expect(getWhatsApp()).rejects.toThrow(
      'src/content/settings/store.yaml (phone)',
    );
    vi.unstubAllEnvs();
  });

  it('fills {store} with the store name in every text that holds it', async () => {
    mockFiles(
      {
        ...makeWhatsApp(),
        header: '¡Hola {store}! Quiero hacer este pedido:',
        greetingTemplate: '¡Hola {store}! Quiero hacer un pedido.',
        contactTemplate: '¡Hola {store}! Soy {name}. {message}',
        offersTemplate: '¡Hola {store}! Ofertas.',
        orderStatusTemplate: '¡Hola {store}! Mi pedido {ref} del {date}.',
      },
      'Otra Tienda',
    );
    const whatsapp = await getWhatsApp();
    expect(whatsapp.header).toBe(
      '¡Hola Otra Tienda! Quiero hacer este pedido:',
    );
    expect(whatsapp.greetingTemplate).toBe(
      '¡Hola Otra Tienda! Quiero hacer un pedido.',
    );
    expect(whatsapp.contactTemplate).toBe(
      '¡Hola Otra Tienda! Soy {name}. {message}',
    );
    expect(whatsapp.offersTemplate).toBe('¡Hola Otra Tienda! Ofertas.');
    expect(whatsapp.orderStatusTemplate).toBe(
      '¡Hola Otra Tienda! Mi pedido {ref} del {date}.',
    );
  });

  it('leaves the other placeholders for the module that builds each message', async () => {
    mockFiles({
      ...makeWhatsApp(),
      lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
      shippingFreeNote: 'Envío: gratis (compra desde {threshold})',
      totalTemplate: '{store}: {total}',
    });
    const whatsapp = await getWhatsApp();
    expect(whatsapp.lineTemplate).toBe(
      '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
    );
    expect(whatsapp.shippingFreeNote).toBe(
      'Envío: gratis (compra desde {threshold})',
    );
    expect(whatsapp.totalTemplate).toBe('BioFitPro: {total}');
  });

  it('keeps the kind and the phone, which are not messages', async () => {
    mockFiles(makeWhatsApp());
    const whatsapp = await getWhatsApp();
    expect(whatsapp.kind).toBe('whatsapp');
    expect(whatsapp.phone).toBe('593999999999');
  });

  it.each([
    ['empty', ''],
    ['missing', undefined],
  ])(
    'gives the store phone when the WhatsApp number is %s',
    async (_, phone) => {
      const { phone: _own, ...rest } = makeWhatsApp();
      mockFiles(phone === undefined ? rest : { ...rest, phone });
      expect((await getWhatsApp()).phone).toBe('593986424406');
    },
  );

  it('keeps the number the WhatsApp settings name over the store phone', async () => {
    mockFiles(makeWhatsApp());
    expect((await getWhatsApp()).phone).toBe('593999999999');
  });

  it('feeds the browser payload the resolved number', async () => {
    mockFiles({ ...makeWhatsApp(), phone: '' });
    expect(whatsappForBrowser(await getWhatsApp(), makeStore()).phone).toBe(
      '593986424406',
    );
  });

  it('feeds the browser payload the filled texts', async () => {
    mockFiles({ ...makeWhatsApp(), header: '¡Hola {store}!' });
    expect(whatsappForBrowser(await getWhatsApp(), makeStore()).header).toBe(
      '¡Hola BioFitPro!',
    );
  });

  it('names the missing file when the WhatsApp settings are absent', async () => {
    getEntry.mockResolvedValue(undefined);
    await expect(getWhatsApp()).rejects.toThrow(
      'Missing settings: src/content/settings/whatsapp.yaml',
    );
  });
});

describe('getStoreValues', () => {
  it('takes the name from the site file and the threshold and surcharge from the store file', async () => {
    getEntry.mockResolvedValueOnce({ data: makeSite() });
    getEntry.mockResolvedValueOnce({
      data: {
        ...makeStore(),
        freeShippingThreshold: 45.5,
        cardSurchargePct: 8,
      },
    });
    const values = await getStoreValues();
    expect(values).toEqual({
      store: 'BioFitPro',
      city: 'Quito, Ecuador',
      threshold: '$45.50',
      surcharge: '8',
    });
    expect(getEntry.mock.calls).toEqual([
      ['settings', 'site'],
      ['settings', 'store'],
    ]);
    expect(
      fillStore('{store} en {city}: {threshold}, {surcharge}%', values),
    ).toBe('BioFitPro en Quito, Ecuador: $45.50, 8%');
  });
});

describe('valuesOf', () => {
  it('drops the kind and keeps the other keys in their order', () => {
    expect(valuesOf(makeSite())).toEqual({
      name: 'BioFitPro',
      titleSeparator: '—',
      defaultTitle: 'BioFitPro EC',
      defaultDescription: 'Tienda en línea.',
      shareImageAlt: 'Logotipo de BioFitPro',
      newTabHint: '(se abre en una pestaña nueva)',
    });
    expect(Object.keys(valuesOf(makeSite()))).toEqual([
      'name',
      'titleSeparator',
      'defaultTitle',
      'defaultDescription',
      'shareImageAlt',
      'newTabHint',
    ]);
  });
});

describe('whatsappForBrowser', () => {
  it('returns the WhatsApp values and the free shipping threshold, without the kind', () => {
    const { kind: _kind, ...values } = makeResolved();
    expect(whatsappForBrowser(makeResolved(), makeStore())).toEqual({
      ...values,
      freeShippingThreshold: 30,
      orderPrefix: '',
    });
  });

  it("carries the store's order prefix", () => {
    const store = { ...makeStore(), orderPrefix: 'BF' };
    expect(whatsappForBrowser(makeResolved(), store).orderPrefix).toBe('BF');
  });

  it('returns a new object, so an edit does not reach the parsed settings', () => {
    const whatsapp = makeResolved();
    const copy = whatsappForBrowser(whatsapp, makeStore());
    copy.header = 'edited';
    expect(whatsapp.header).toBe('Hola:');
  });

  it('carries a null threshold when the store has no free shipping, and keeps 0', () => {
    const { freeShippingThreshold: _gone, ...without } = makeStore();
    expect(
      whatsappForBrowser(makeResolved(), without).freeShippingThreshold,
    ).toBeNull();
    expect(
      whatsappForBrowser(makeResolved(), {
        ...without,
        freeShippingThreshold: 0,
      }).freeShippingThreshold,
    ).toBe(0);
  });

  it('survives a JSON round trip, as the data attribute needs', () => {
    const browser = whatsappForBrowser(makeResolved(), makeStore());
    expect(JSON.parse(JSON.stringify(browser))).toEqual(browser);
  });
});

describe('a text that names a value the store has not set', () => {
  it('stops getSettings, naming the file and the field', async () => {
    const { cardSurchargePct: _gone, ...store } = makeStore();
    getEntry.mockImplementation(async (_collection: string, id: string) => ({
      data:
        id === 'store'
          ? store
          : { kind: 'announcement', text: 'Tarjeta {surcharge}%' },
    }));
    await expect(getSettings('announcement')).rejects.toThrow(
      'settings/announcement: {surcharge} is used in "text", but "Recargo con tarjeta (%)" is empty.',
    );
  });
});
