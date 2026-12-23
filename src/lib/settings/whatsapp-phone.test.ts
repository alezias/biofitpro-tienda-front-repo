import { describe, expect, it } from 'vitest';
import {
  resolveWhatsAppPhone,
  TEST_WHATSAPP_PHONE,
  whatsAppPhoneForBuild,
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
    expect(whatsAppPhoneForBuild(STORE.phone, PREVIEW)).toBe('593986424406');
  });

  it.each([
    ['production', PRODUCTION],
    ['local', LOCAL],
  ])('keeps the store number in a %s build', (_name, build) => {
    expect(whatsAppPhoneForBuild(STORE.phone, build)).toBe(STORE.phone);
  });

  it('keeps a missing number missing on a preview', () => {
    expect(whatsAppPhoneForBuild('', PREVIEW)).toBe('');
  });

  it('stops a production build that has the test number', () => {
    expect(() =>
      whatsAppPhoneForBuild(TEST_WHATSAPP_PHONE, PRODUCTION),
    ).toThrow('test WhatsApp number');
  });
});
