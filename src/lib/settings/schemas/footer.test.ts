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
  help: {
    faq: 'Preguntas frecuentes',
    payment: 'Medios de pago',
    shipping: 'Envíos',
    about: 'Nosotros',
  },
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

  it('refuses a file that lacks any one of its keys', () => {
    const data = makeFooter();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return footerSchema().safeParse(file).success;
    });
    expect(accepted).toEqual([]);
  });

  it('refuses an empty shop-all label', () => {
    expect(
      footerSchema().safeParse({ ...makeFooter(), shopAllLabel: '' }).success,
    ).toBe(false);
  });

  it.each(['faq', 'payment', 'shipping', 'about'])(
    'refuses an empty help link %s, and a missing one',
    (key) => {
      const footer = makeFooter();
      expect(
        footerSchema().safeParse({
          ...footer,
          help: { ...footer.help, [key]: '' },
        }).success,
      ).toBe(false);
      const help: Record<string, unknown> = { ...footer.help };
      delete help[key];
      expect(footerSchema().safeParse({ ...footer, help }).success).toBe(false);
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(footerSchema())).toEqual([]);
    expect(undescribedFields(footerSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(footerSchema().shape.legalLine.meta()).toEqual({
      title: 'Línea legal',
      description:
        'Línea legal al pie. Conserva {year} (el año) y {store} (el nombre de la tienda): el sitio los rellena. El monto de {threshold} se cambia en "Envío gratis desde", en los ajustes de la tienda. El número de {surcharge} se cambia en "Recargo con tarjeta (%)", en los ajustes de la tienda.',
    });
    expect(footerSchema('en').shape.legalLine.meta()).toEqual({
      description:
        'Legal line at the bottom. Placeholders: {year}, {store}. The {threshold} amount is edited in "Free shipping threshold", in the store settings. The {surcharge} number is edited in "Card surcharge pct", in the store settings.',
    });
  });
});
