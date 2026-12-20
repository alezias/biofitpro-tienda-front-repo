import { describe, expect, it } from 'vitest';
import { analyticsConfigFor, parseAnalyticsConfig } from './config';

const GA = 'G-ABC123XYZ9';
const META = '123456789012345';
const TIKTOK = 'ABCDEFGHIJ1234567890';

describe('analyticsConfigFor', () => {
  it('is off when the switch is off, whatever the IDs', () => {
    expect(
      analyticsConfigFor(
        { ga4Id: GA, metaPixelId: META, tiktokPixelId: TIKTOK },
        false,
      ),
    ).toBeUndefined();
  });

  it('is off when the switch is on and no service has an ID', () => {
    expect(analyticsConfigFor({}, true)).toBeUndefined();
    expect(
      analyticsConfigFor(
        { ga4Id: '', metaPixelId: '', tiktokPixelId: '' },
        true,
      ),
    ).toBeUndefined();
  });

  it('keeps each service that has an ID and leaves the others out', () => {
    expect(analyticsConfigFor({ metaPixelId: META, ga4Id: '' }, true)).toEqual({
      metaPixelId: META,
      consentRequired: false,
    });
  });

  it('keeps all three IDs and the consent setting', () => {
    expect(
      analyticsConfigFor(
        {
          ga4Id: GA,
          metaPixelId: META,
          tiktokPixelId: TIKTOK,
          consentRequired: true,
        },
        true,
      ),
    ).toEqual({
      ga4Id: GA,
      metaPixelId: META,
      tiktokPixelId: TIKTOK,
      consentRequired: true,
    });
  });

  it('drops an ID whose format is wrong', () => {
    expect(
      analyticsConfigFor({ ga4Id: 'UA-1-1', tiktokPixelId: TIKTOK }, true),
    ).toEqual({
      tiktokPixelId: TIKTOK,
      consentRequired: false,
    });
  });
});

describe('parseAnalyticsConfig', () => {
  it('reads what the layout wrote', () => {
    const config = { ga4Id: GA, tiktokPixelId: TIKTOK, consentRequired: true };
    expect(parseAnalyticsConfig(JSON.stringify(config))).toEqual(config);
  });

  it.each([
    ['a missing attribute', undefined],
    ['text that is not JSON', 'not json'],
    ['null', 'null'],
    ['a list', '[]'],
    ['a number', '5'],
    ['an object with no ID', '{"consentRequired":false}'],
    ['an ID of the wrong type', '{"ga4Id":5}'],
    ['an ID of the wrong format', '{"ga4Id":"G-1"}'],
  ])('is off for %s', (_, text) => {
    expect(parseAnalyticsConfig(text)).toBeUndefined();
  });

  it('treats consentRequired as true only when it is the boolean true', () => {
    expect(
      parseAnalyticsConfig(`{"ga4Id":"${GA}","consentRequired":"true"}`)
        ?.consentRequired,
    ).toBe(false);
  });

  it('ignores keys it does not know, even prototype ones', () => {
    const config = parseAnalyticsConfig(
      `{"ga4Id":"${GA}","__proto__":{"x":1},"constructor":"y","toString":"z"}`,
    );
    expect(config).toEqual({ ga4Id: GA, consentRequired: false });
  });
});
