import { describe, expect, it } from 'vitest';
import { resolveWhatsAppPhone } from './whatsapp-phone';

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
