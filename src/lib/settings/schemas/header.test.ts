import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { headerSchema } from './header';

const makeHeader = (): Settings<'header'> => ({
  kind: 'header',
  nav: {
    home: 'Inicio',
    shop: 'Tienda',
    combos: 'Combos',
    about: 'Nosotros',
    contact: 'Contacto',
  },
  whatsappLabel: 'WhatsApp',
  skipLabel: 'Saltar al contenido',
  aria: {
    logo: 'BioFitPro, ir al inicio',
    nav: 'Principal',
    cart: 'Abrir carrito',
    menu: 'Abrir menú',
  },
  theme: { toLight: 'Activar modo claro', toDark: 'Activar modo oscuro' },
});

describe('headerSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(headerSchema().parse(makeHeader())).toEqual(makeHeader());
  });

  it('refuses a file that lacks any one of its keys', () => {
    const data = makeHeader();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return headerSchema().safeParse(file).success;
    });
    expect(accepted).toEqual([]);
  });

  it('refuses an empty skip label', () => {
    expect(
      headerSchema().safeParse({ ...makeHeader(), skipLabel: '' }).success,
    ).toBe(false);
  });

  it.each(['home', 'shop', 'combos', 'about', 'contact'])(
    'refuses an empty label of the %s menu link, and a missing one',
    (key) => {
      const header = makeHeader();
      expect(
        headerSchema().safeParse({
          ...header,
          nav: { ...header.nav, [key]: '' },
        }).success,
      ).toBe(false);
      const nav: Record<string, unknown> = { ...header.nav };
      delete nav[key];
      expect(headerSchema().safeParse({ ...header, nav }).success).toBe(false);
    },
  );

  it.each(['logo', 'nav', 'cart', 'menu'])(
    'refuses an empty screen-reader name %s',
    (key) => {
      const header = makeHeader();
      expect(
        headerSchema().safeParse({
          ...header,
          aria: { ...header.aria, [key]: '' },
        }).success,
      ).toBe(false);
    },
  );

  it.each(['toLight', 'toDark'])('refuses an empty theme name %s', (key) => {
    const header = makeHeader();
    expect(
      headerSchema().safeParse({
        ...header,
        theme: { ...header.theme, [key]: '' },
      }).success,
    ).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(headerSchema())).toEqual([]);
    expect(undescribedFields(headerSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(headerSchema().shape.skipLabel.meta()).toEqual({
      title: 'Enlace: saltar al contenido',
      description:
        'Texto del enlace que salta el encabezado y va al contenido de la página; solo se ve cuando recibe el foco del teclado.',
    });
    expect(headerSchema('en').shape.skipLabel.meta()).toEqual({
      description:
        'Label of the link that jumps past the header to the page content; it shows only when it has keyboard focus.',
    });
  });
});
