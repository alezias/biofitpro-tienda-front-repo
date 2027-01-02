import { describe, expect, it } from 'vitest';
import {
  assertLiveStorePhone,
  resolveWhatsAppPhone,
  TEST_WHATSAPP_PHONE,
  whatsAppPhoneForBuild,
  whatsAppPhoneField,
} from './whatsapp-phone';

const STORE = { phone: '593999999999' };

describe('resolveWhatsAppPhone', () => {
  it('uses the store phone when the WhatsApp settings name none', () => {
    expect(resolveWhatsAppPhone({}, STORE)).toBe('593999999999');
  });

  it('uses the number the WhatsApp settings name over the store phone', () => {
    expect(resolveWhatsAppPhone({ phone: '593991234567' }, STORE)).toBe(
      '593991234567',
    );
  });

  it('treats an empty number as unset, so the store phone is used', () => {
    expect(resolveWhatsAppPhone({ phone: '' }, STORE)).toBe('593999999999');
  });

  it('treats an explicitly undefined number as unset', () => {
    expect(resolveWhatsAppPhone({ phone: undefined }, STORE)).toBe(
      '593999999999',
    );
  });

  it('gives an empty text when neither names a number, so the order link reports it', () => {
    expect(resolveWhatsAppPhone({}, { phone: '' })).toBe('');
  });
});

describe('whatsAppPhoneForBuild', () => {
  const PREVIEW = { preview: true, production: false };
  const PRODUCTION = { preview: false, production: true };
  const LOCAL = { preview: false, production: false };

  it('sends the orders of a preview to the test number', () => {
    expect(whatsAppPhoneForBuild(STORE.phone, '593977777777', PREVIEW)).toBe(
      '593977777777',
    );
  });

  it.each([
    ['empty', ''],
    ['missing', undefined],
  ])(
    "sends to the constant, never the store's number, when the test number is %s",
    (_name, testPhone) => {
      expect(whatsAppPhoneForBuild(STORE.phone, testPhone, PREVIEW)).toBe(
        '593986424406',
      );
    },
  );

  it("sends a preview to the store's number when the owner wrote it as the test number", () => {
    expect(whatsAppPhoneForBuild(STORE.phone, STORE.phone, PREVIEW)).toBe(
      STORE.phone,
    );
  });

  it.each([
    ['production', PRODUCTION],
    ['local', LOCAL],
  ])('keeps the store number in a %s build', (_name, build) => {
    expect(whatsAppPhoneForBuild(STORE.phone, '593977777777', build)).toBe(
      STORE.phone,
    );
  });

  it('keeps a missing number missing on a preview', () => {
    expect(whatsAppPhoneForBuild('', '593977777777', PREVIEW)).toBe('');
  });

  it('stops a production build that has the test number', () => {
    expect(() =>
      whatsAppPhoneForBuild(TEST_WHATSAPP_PHONE, '', PRODUCTION),
    ).toThrow('test WhatsApp number');
  });
});

describe('assertLiveStorePhone', () => {
  it('stops a live build that shows the test number as the store phone, in Spanish and English', () => {
    expect(() => assertLiveStorePhone(TEST_WHATSAPP_PHONE)).toThrow(
      new Error(
        `El sitio en vivo no puede mostrar el número de prueba ${TEST_WHATSAPP_PHONE}. Ponga el número de la tienda en src/content/settings/store.yaml (phone).\nThe live site cannot show the test number ${TEST_WHATSAPP_PHONE}. Set the store's number in src/content/settings/store.yaml (phone).`,
      ),
    );
  });

  it('accepts any other store phone', () => {
    expect(() => assertLiveStorePhone(STORE.phone)).not.toThrow();
  });
});

describe('whatsAppPhoneField', () => {
  it('names the store phone when the WhatsApp settings have no number of their own', () => {
    expect(whatsAppPhoneField({ phone: '' })).toBe('settings/store#phone');
    expect(whatsAppPhoneField({})).toBe('settings/store#phone');
  });

  it('names the WhatsApp number when the settings have one', () => {
    expect(whatsAppPhoneField({ phone: '593986424406' })).toBe(
      'settings/whatsapp#phone',
    );
  });
});
