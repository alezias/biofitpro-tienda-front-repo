import { describe, expect, it } from 'vitest';
import storeJson from '../../data/settings/store.json';
import whatsappJson from '../../data/settings/whatsapp.json';
import {
  phoneSchema,
  storeSettingsSchema,
  whatsappSettingsSchema,
} from './schema';

describe('storeSettingsSchema', () => {
  it('accepts store.json', () => {
    expect(storeSettingsSchema.safeParse(storeJson).success).toBe(true);
  });

  it('refuses a threshold written as text', () => {
    expect(
      storeSettingsSchema.safeParse({
        ...storeJson,
        freeShippingThreshold: '30',
      }).success,
    ).toBe(false);
  });

  it.each([
    [
      'instagram',
      { ...storeJson.instagram, url: 'http://www.instagram.com/x/' },
    ],
    ['tiktok', { ...storeJson.tiktok, url: 'javascript:alert(1)' }],
  ])('refuses a %s link that is not https', (key, value) => {
    expect(
      storeSettingsSchema.safeParse({ ...storeJson, [key]: value }).success,
    ).toBe(false);
  });

  it.each(['linktree', 'mapEmbedUrl'])(
    'refuses an http or script %s',
    (key) => {
      for (const bad of ['http://example.com/', 'javascript:alert(1)']) {
        expect(
          storeSettingsSchema.safeParse({ ...storeJson, [key]: bad }).success,
        ).toBe(false);
      }
    },
  );

  it('accepts the https links of store.json', () => {
    const parsed = storeSettingsSchema.parse(storeJson);
    expect(parsed.linktree.startsWith('https://')).toBe(true);
    expect(parsed.mapEmbedUrl.startsWith('https://')).toBe(true);
  });

  it('refuses a link that is not a URL', () => {
    expect(
      storeSettingsSchema.safeParse({ ...storeJson, linktree: 'linktr.ee' })
        .success,
    ).toBe(false);
  });

  it('refuses a file without its address', () => {
    const { address: _address, ...rest } = storeJson;
    expect(storeSettingsSchema.safeParse(rest).success).toBe(false);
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

describe('whatsappSettingsSchema', () => {
  it('accepts whatsapp.json', () => {
    expect(whatsappSettingsSchema.safeParse(whatsappJson).success).toBe(true);
  });

  it('accepts an empty footer, the one text that may be empty', () => {
    expect(
      whatsappSettingsSchema.safeParse({ ...whatsappJson, footer: '' }).success,
    ).toBe(true);
  });

  it('refuses an empty header', () => {
    expect(
      whatsappSettingsSchema.safeParse({ ...whatsappJson, header: '' }).success,
    ).toBe(false);
  });

  it('refuses a phone with a plus sign', () => {
    expect(
      whatsappSettingsSchema.safeParse({
        ...whatsappJson,
        phone: '+593986424406',
      }).success,
    ).toBe(false);
  });
});
