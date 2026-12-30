import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { footerSchema } from './footer';

const makeFooter = (): Settings<'footer'> => ({
  kind: 'footer',
  tagline: 'Nutrición deportiva y bienestar.',
  whatsappButton: 'Pedir por WhatsApp',
  shopTitle: 'Tienda',
  shopAllLabel: 'Ver toda la tienda',
  helpTitle: 'Ayuda',
  help: [
    { label: 'Preguntas frecuentes', href: '/#preguntas' },
    { label: 'Medios de pago', href: '/#faq-pagos' },
    { label: 'Envíos', href: '/#faq-envios' },
    { label: 'Nosotros', href: '/nosotros/' },
  ],
  contactTitle: 'Contacto',
  whatsappLabel: 'WhatsApp',
  instagramLabel: 'Instagram',
  tiktokLabel: 'TikTok',
  legalLine: '© {year} BioFitPro EC. Precios en USD.',
});

describe('footerSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(footerSchema().parse(makeFooter())).toEqual(makeFooter());
  });

  it('refuses a file that lacks any one of its keys but help', () => {
    const data = makeFooter();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return footerSchema().safeParse(file).success;
    });
    expect(accepted).toEqual(['help']);
  });

  it('reads a file with no help key as an empty list, so the column is not drawn', () => {
    const file: Record<string, unknown> = { ...makeFooter() };
    delete file.help;
    expect(footerSchema().parse(file).help).toEqual([]);
  });

  it('refuses an empty shop-all label', () => {
    expect(
      footerSchema().safeParse({ ...makeFooter(), shopAllLabel: '' }).success,
    ).toBe(false);
  });

  it('accepts an empty help list, so the column is not drawn', () => {
    expect(
      footerSchema().safeParse({ ...makeFooter(), help: [] }).success,
    ).toBe(true);
  });

  it('refuses a help link with an empty label or address, and one with no address', () => {
    const footer = makeFooter();
    for (const link of [
      { label: '', href: '/nosotros/' },
      { label: 'Nosotros', href: '' },
      { label: 'Nosotros' },
      { label: 'Nosotros', href: 'nosotros/' },
    ]) {
      expect(
        footerSchema().safeParse({ ...footer, help: [link] }).success,
      ).toBe(false);
    }
  });

  it('describes every field', () => {
    expect(undescribedFields(footerSchema())).toEqual([]);
    expect(undescribedFields(footerSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(footerSchema().shape.legalLine.meta()).toEqual({
      title: 'Línea legal',
      description:
        'Línea legal al pie. Conserva {year} (el año) y {store} (el nombre de la tienda): el sitio los rellena.',
    });
    expect(footerSchema('en').shape.legalLine.meta()).toEqual({
      description: 'Legal line at the bottom. Placeholders: {year}, {store}.',
    });
  });
});
