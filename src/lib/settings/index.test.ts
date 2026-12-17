import { describe, expect, it } from 'vitest';
import storeJson from '../../data/settings/store.json';
import whatsappJson from '../../data/settings/whatsapp.json';
import { settings, whatsapp, whatsappForBrowser } from './index';

describe('parsed settings', () => {
  it('keep every key of store.json', () => {
    expect(settings).toEqual(storeJson);
  });

  it('keep every key of whatsapp.json, with the test number', () => {
    expect(whatsapp).toEqual(whatsappJson);
    expect(whatsapp.phone).toBe('593986424406');
  });
});

describe('whatsappForBrowser', () => {
  it('returns the WhatsApp settings and the free shipping threshold', () => {
    expect(whatsappForBrowser()).toEqual({
      ...whatsappJson,
      freeShippingThreshold: 30,
    });
  });

  it('returns a new object, so an edit does not reach the parsed settings', () => {
    const copy = whatsappForBrowser();
    copy.header = 'edited';
    expect(whatsapp.header).toBe(whatsappJson.header);
  });

  it('survives a JSON round trip, as the data attribute needs', () => {
    const browser = whatsappForBrowser();
    expect(JSON.parse(JSON.stringify(browser))).toEqual(browser);
  });
});
