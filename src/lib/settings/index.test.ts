import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from './schema';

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
  phone: '593986424406',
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
  offersTemplate: 'Ofertas: {phone}',
  footer: '¡Gracias!',
  missingPhoneMessage: 'Sin número.',
});

const makeStore = (): Settings<'store'> => ({
  kind: 'store',
  city: 'Quito, Ecuador',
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
  it('read the store and the WhatsApp files', async () => {
    getEntry.mockResolvedValueOnce({ data: makeStore() });
    getEntry.mockResolvedValueOnce({ data: makeWhatsApp() });
    expect(await getStore()).toEqual(makeStore());
    expect(await getWhatsApp()).toEqual(makeWhatsApp());
    expect(getEntry.mock.calls).toEqual([
      ['settings', 'store'],
      ['settings', 'whatsapp'],
    ]);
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
      threshold: '$45.50',
      surcharge: '8',
    });
    expect(getEntry.mock.calls).toEqual([
      ['settings', 'site'],
      ['settings', 'store'],
    ]);
    expect(fillStore('{store}: {threshold}, {surcharge}%', values)).toBe(
      'BioFitPro: $45.50, 8%',
    );
  });
});

describe('valuesOf', () => {
  it('drops the kind and keeps the other keys in their order', () => {
    expect(valuesOf(makeSite())).toEqual({
      name: 'BioFitPro',
      defaultTitle: 'BioFitPro EC',
      defaultDescription: 'Tienda en línea.',
      shareImageAlt: 'Logotipo de BioFitPro',
      newTabHint: '(se abre en una pestaña nueva)',
    });
    expect(Object.keys(valuesOf(makeSite()))).toEqual([
      'name',
      'defaultTitle',
      'defaultDescription',
      'shareImageAlt',
      'newTabHint',
    ]);
  });
});

describe('whatsappForBrowser', () => {
  it('returns the WhatsApp values and the free shipping threshold, without the kind', () => {
    const { kind: _kind, ...values } = makeWhatsApp();
    expect(whatsappForBrowser(makeWhatsApp(), makeStore())).toEqual({
      ...values,
      freeShippingThreshold: 30,
    });
  });

  it('returns a new object, so an edit does not reach the parsed settings', () => {
    const whatsapp = makeWhatsApp();
    const copy = whatsappForBrowser(whatsapp, makeStore());
    copy.header = 'edited';
    expect(whatsapp.header).toBe('Hola:');
  });

  it('survives a JSON round trip, as the data attribute needs', () => {
    const browser = whatsappForBrowser(makeWhatsApp(), makeStore());
    expect(JSON.parse(JSON.stringify(browser))).toEqual(browser);
  });
});
