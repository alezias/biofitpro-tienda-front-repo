import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { analyticsSchema } from './analytics';

const makeAnalytics = (): Settings<'analytics'> => ({
  kind: 'analytics',
  ga4Id: 'G-ABC123XYZ9',
  metaPixelId: '123456789012345',
  tiktokPixelId: 'ABCDEFGHIJ1234567890',
  consentRequired: false,
});

describe('analyticsSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(analyticsSchema().parse(makeAnalytics())).toEqual(makeAnalytics());
  });

  it('accepts a file with only its kind: every service is off', () => {
    expect(analyticsSchema().safeParse({ kind: 'analytics' }).success).toBe(
      true,
    );
  });

  it('turns consent off when the file does not say', () => {
    expect(analyticsSchema().parse({ kind: 'analytics' })).toEqual({
      kind: 'analytics',
      consentRequired: false,
    });
  });

  it('refuses a file that lacks its kind', () => {
    const { kind: _kind, ...file } = makeAnalytics();
    expect(analyticsSchema().safeParse(file).success).toBe(false);
  });

  it.each(['ga4Id', 'metaPixelId', 'tiktokPixelId'])(
    'accepts an empty %s, as a cleared form field leaves',
    (key) => {
      expect(
        analyticsSchema().safeParse({ kind: 'analytics', [key]: '' }).success,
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
      analyticsSchema().safeParse({ kind: 'analytics', [key]: value }).success,
    ).toBe(accepted);
  });

  it.each(['true', 1, null])('refuses consentRequired %j', (value) => {
    expect(
      analyticsSchema().safeParse({ kind: 'analytics', consentRequired: value })
        .success,
    ).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(analyticsSchema())).toEqual([]);
    expect(undescribedFields(analyticsSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(analyticsSchema().shape.ga4Id.meta()).toEqual({
      title: 'ID de Google Analytics 4',
      description:
        'ID de medición de Google Analytics 4, como G-ABC123XYZ9. Déjalo vacío para mantener Google Analytics apagado.',
    });
    expect(analyticsSchema('en').shape.ga4Id.meta()).toEqual({
      description:
        'Google Analytics 4 measurement ID, like G-ABC123XYZ9. Leave empty to keep Google Analytics off.',
    });
  });
});
