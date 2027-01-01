import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { siteSchema } from './site';

const makeSite = (): Settings<'site'> => ({
  kind: 'site',
  name: 'BioFitPro',
  titleSeparator: '—',
  defaultTitle: 'BioFitPro EC — Tienda en línea',
  defaultDescription:
    'Nutrición deportiva y bienestar con la frescura del verde. Pide por WhatsApp desde Quito, Ecuador.',
  shareImageAlt: 'Logotipo de BioFitPro en Quito',
  newTabHint: '(se abre en una pestaña nueva)',
});

describe('siteSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(siteSchema().parse(makeSite())).toEqual(makeSite());
  });

  it('refuses a file that lacks any one of its keys', () => {
    const data = makeSite();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return siteSchema().safeParse(file).success;
    });
    // These texts have a default in src/lib/content-defaults.ts, so a file may leave them out.
    expect(accepted).toEqual(['titleSeparator', 'newTabHint']);
  });

  it.each(['name', 'newTabHint'])('refuses an empty %s', (key) => {
    expect(siteSchema().safeParse({ ...makeSite(), [key]: '' }).success).toBe(
      false,
    );
  });

  it.each(['googleSiteVerification', 'bingSiteVerification'])(
    'accepts %s missing, empty, or a plain token',
    (key) => {
      expect(siteSchema().safeParse(makeSite()).success).toBe(true);
      expect(siteSchema().safeParse({ ...makeSite(), [key]: '' }).success).toBe(
        true,
      );
      expect(
        siteSchema().safeParse({ ...makeSite(), [key]: 'aB-3_x.9=' }).success,
      ).toBe(true);
    },
  );

  it.each(['googleSiteVerification', 'bingSiteVerification'])(
    'refuses %s with spaces, quotes, angle brackets or a line break',
    (key) => {
      for (const value of [
        'two words',
        'a"b',
        "a'b",
        '<meta name="x" content="y">',
        'a>b',
        'abc\n',
        ' abc',
        42,
      ])
        expect(
          siteSchema().safeParse({ ...makeSite(), [key]: value }).success,
        ).toBe(false);
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(siteSchema())).toEqual([]);
    expect(undescribedFields(siteSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(siteSchema().shape.name.meta()).toEqual({
      title: 'Nombre de la tienda',
      description:
        'Nombre de la tienda, escrito una sola vez aquí. Los demás textos lo nombran con {store}; el pie de página lo muestra como texto del logo.',
    });
    expect(siteSchema('en').shape.name.meta()).toEqual({
      description:
        'Store name, written once here. Other copy names it with the placeholder {store}; the footer shows it as the logo text.',
    });
  });
});
