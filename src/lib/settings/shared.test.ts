import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { settingsSchema } from './schema';
import { analyticsSchema } from './schemas/analytics';
import { siteSchema } from './schemas/site';
import { storeSchema } from './schemas/store';
import { whatsappSchema } from './schemas/whatsapp';
import { emptyOr } from './shared';

describe('emptyOr', () => {
  const digits = () => emptyOr(z.string().regex(/^\d+$/, 'solo números'));

  it('accepts the empty text and any text the check accepts', () => {
    expect(digits().safeParse('').success).toBe(true);
    expect(digits().safeParse('12').success).toBe(true);
  });

  it('gives the check its own message for any other text', () => {
    expect(
      digits()
        .safeParse('1a')
        .error?.issues.map((issue) => issue.message),
    ).toEqual(['solo números']);
  });

  it('gives back the value the check returns, as z.url trims a URL', () => {
    expect(
      emptyOr(z.url({ protocol: /^https$/ })).parse(' https://g.page/r/x '),
    ).toBe('https://g.page/r/x');
  });

  it('is a plain string in the JSON Schema', () => {
    expect(z.toJSONSchema(digits())).toMatchObject({ type: 'string' });
    expect(JSON.stringify(z.toJSONSchema(digits()))).not.toContain('anyOf');
  });
});

/** The optional fields that may be empty: each with values it accepts and values it refuses. */
const EMPTY_OK_FIELDS: readonly [
  name: string,
  field: () => z.ZodType,
  accepted: readonly unknown[],
  refused: readonly unknown[],
][] = [
  [
    'the WhatsApp phone',
    () => whatsappSchema().shape.phone,
    [undefined, '', '593986424406', '12345678'],
    [
      '1234567',
      '0986424406',
      '+593986424406',
      '593 98 642 4406',
      'abc',
      '1'.repeat(16),
      ' 593986424406',
    ],
  ],
  [
    'the country code',
    () => storeSchema().shape.countryCode,
    [undefined, '', 'EC'],
    ['ec', 'ECU', 'E', ' EC', 'E1', 'E C', 'EC ', 'E\n'],
  ],
  [
    'the order prefix',
    () => storeSchema().shape.orderPrefix,
    [undefined, '', 'BF', 'TIENDA', 'A1', '0'],
    ['bf', 'TIENDAS', 'BF-', 'B F', ' BF', 'Ñ'],
  ],
  [
    'the review link, an optional https URL',
    () => storeSchema().shape.reviewUrl,
    [
      undefined,
      '',
      'https://g.page/r/abc/review',
      'https://www.google.com/maps?q=1,2&output=embed',
      'HTTPS://EXAMPLE.COM',
      ' https://g.page/r/x',
    ],
    [
      'http://g.page/r/abc',
      'javascript:alert(1)',
      'data:text/html,hi',
      'linktr.ee/x',
      'https://',
      'https://exa mple.com',
      ' ',
      'mailto:a@b.co',
      'https://%20.com',
    ],
  ],
  [
    'the Google verification token',
    () => siteSchema().shape.googleSiteVerification,
    [undefined, '', 'abc-123_XYZ', 'a/b=c+d'],
    ['a b', 'a"b', "a'b", 'a<b', 'a>b', 'a\nb', ' abc'],
  ],
  [
    'the Bing verification token',
    () => siteSchema().shape.bingSiteVerification,
    [undefined, '', 'abc-123_XYZ', 'a/b=c+d'],
    ['a b', 'a"b', "a'b", 'a<b', 'a>b', 'a\nb', ' abc'],
  ],
  [
    'the Google Analytics 4 ID',
    () => analyticsSchema().shape.ga4Id,
    [undefined, '', 'G-ABC123XYZ9'],
    ['G-ABCDE', 'g-ABC123', 'G-ABC 123', 'XG-ABC123', 'G-ABC123XYZ9 '],
  ],
  [
    'the Meta Pixel ID',
    () => analyticsSchema().shape.metaPixelId,
    [undefined, '', '1234567890'],
    ['123456789', '1234567890a', '12 345678901', '+1234567890', '1'.repeat(21)],
  ],
  [
    'the TikTok Pixel ID',
    () => analyticsSchema().shape.tiktokPixelId,
    [undefined, '', 'ABCDEFGHIJ0123456789'],
    ['ABCDEFGHI', 'abcdefghij', 'ABC-DEFGHIJ', 'A'.repeat(36)],
  ],
];

describe('the optional fields that may be empty', () => {
  it.each(EMPTY_OK_FIELDS)(
    'accepts and refuses the right values for %s',
    (_name, field, accepted, refused) => {
      const schema = field();
      expect(
        accepted.filter((value) => !schema.safeParse(value).success),
      ).toEqual([]);
      expect(
        refused.filter((value) => schema.safeParse(value).success),
      ).toEqual([]);
    },
  );

  it('gives the review link the value z.url gives, trimmed', () => {
    expect(
      storeSchema().shape.reviewUrl.safeParse(' https://g.page/r/x ').data,
    ).toBe('https://g.page/r/x');
  });
});

describe('the settings JSON Schema', () => {
  it('has no anyOf left, so each optional text is a plain text field', () => {
    expect(JSON.stringify(z.toJSONSchema(settingsSchema()))).not.toContain(
      'anyOf',
    );
  });

  it.each([
    ['whatsapp', 'phone'],
    ['store', 'countryCode'],
    ['store', 'orderPrefix'],
    ['store', 'reviewUrl'],
    ['site', 'googleSiteVerification'],
    ['site', 'bingSiteVerification'],
    ['analytics', 'ga4Id'],
    ['analytics', 'metaPixelId'],
    ['analytics', 'tiktokPixelId'],
  ])('gives %s.%s the type string', (kind, key) => {
    const json = z.toJSONSchema(settingsSchema()) as {
      oneOf: {
        properties: Record<string, { const?: string } & object>;
      }[];
    };
    const group = json.oneOf.find(
      (candidate) => candidate.properties.kind?.const === kind,
    );
    expect(group?.properties[key]).toMatchObject({ type: 'string' });
    expect(group?.properties[key]).not.toHaveProperty('anyOf');
  });
});

describe('the messages of the link, token and ID fields', () => {
  const cases = [
    {
      language: 'es',
      link: 'Escribe la dirección completa, empezando por https://.',
      token: 'Pega solo el código, sin espacios, comillas ni los signos < >.',
      id: 'Este ID no tiene el formato correcto: cópialo tal como aparece en el servicio.',
    },
    {
      language: 'en',
      link: 'Write the full address, starting with https://.',
      token: 'Paste only the code, with no spaces, quotes or angle brackets.',
      id: 'This ID is not in the right format: copy it as the service shows it.',
    },
  ] as const;

  const messagesOf = (schema: z.ZodType, value: unknown) =>
    schema.safeParse(value).error?.issues.map((issue) => issue.message);

  it.each(cases)(
    'gives the $language message for a link, a token and an ID that are refused',
    ({ language, link, token, id }) => {
      expect(
        messagesOf(
          storeSchema(language).shape.mapEmbedUrl,
          'http://maps.example',
        ),
      ).toEqual([link]);
      expect(
        messagesOf(
          storeSchema(language).shape.reviewUrl,
          'http://g.page/r/abc',
        ),
      ).toEqual([link]);
      expect(
        messagesOf(siteSchema(language).shape.googleSiteVerification, 'a b'),
      ).toEqual([token]);
      expect(
        messagesOf(siteSchema(language).shape.bingSiteVerification, 'a<b'),
      ).toEqual([token]);
      expect(
        messagesOf(analyticsSchema(language).shape.ga4Id, 'G-ABCDE'),
      ).toEqual([id]);
      expect(
        messagesOf(analyticsSchema(language).shape.metaPixelId, '123456789'),
      ).toEqual([id]);
    },
  );
});
