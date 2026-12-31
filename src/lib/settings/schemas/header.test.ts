import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { headerSchema, MAX_MENU_LINKS } from './header';

const makeLinks = (count: number): Settings<'header'>['nav'] =>
  Array.from({ length: count }, (_, index) => ({
    label: `Enlace ${index + 1}`,
    href: `/nosotros/?n=${index + 1}`,
  }));

const makeHeader = (): Settings<'header'> => ({
  kind: 'header',
  nav: [
    { label: 'Inicio', href: '/' },
    { label: 'Tienda', href: '/tienda/' },
    { label: 'Combos', href: '/tienda/combos/' },
    { label: 'Nosotros', href: '/nosotros/' },
    { label: 'Contacto', href: '/contacto/' },
  ],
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
    // These texts have a default in src/lib/content-defaults.ts, so a file may leave them out.
    expect(accepted).toEqual(['skipLabel', 'aria', 'theme']);
  });

  it('refuses an empty skip label', () => {
    expect(
      headerSchema().safeParse({ ...makeHeader(), skipLabel: '' }).success,
    ).toBe(false);
  });

  it('accepts a menu of one link up to the most the bar holds', () => {
    const header = makeHeader();
    expect(
      headerSchema().safeParse({ ...header, nav: makeLinks(1) }).success,
    ).toBe(true);
    expect(
      headerSchema().safeParse({
        ...header,
        nav: makeLinks(MAX_MENU_LINKS),
      }).success,
    ).toBe(true);
  });

  it('refuses an empty menu, with the message of the language', () => {
    const result = headerSchema().safeParse({ ...makeHeader(), nav: [] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      'El menú necesita al menos un enlace: escribe uno.',
    );
  });

  it('refuses a menu longer than the most the bar holds, with its limit in the message', () => {
    const result = headerSchema().safeParse({
      ...makeHeader(),
      nav: makeLinks(MAX_MENU_LINKS + 1),
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      `El menú admite como máximo ${MAX_MENU_LINKS} enlaces: quita uno para agregar otro.`,
    );
  });

  it('refuses a menu link with an empty label, and one with no label', () => {
    const header = makeHeader();
    expect(
      headerSchema().safeParse({
        ...header,
        nav: [{ label: '', href: '/nosotros/' }],
      }).success,
    ).toBe(false);
    expect(
      headerSchema().safeParse({
        ...header,
        nav: [{ href: '/nosotros/' }],
      }).success,
    ).toBe(false);
  });

  it.each([
    'nosotros/',
    '//example.com/',
    'http://example.com/',
    'mailto:ventas@example.com',
    '',
  ])('refuses the address %j of a menu link', (href) => {
    const header = makeHeader();
    expect(
      headerSchema().safeParse({
        ...header,
        nav: [{ label: 'Enlace', href }],
      }).success,
    ).toBe(false);
  });

  it('accepts a path of the site and a full https address in a menu link', () => {
    const header = makeHeader();
    expect(
      headerSchema().safeParse({
        ...header,
        nav: [
          { label: 'Proteínas', href: '/tienda/proteinas/' },
          { label: 'Guía', href: 'https://example.com/guia' },
        ],
      }).success,
    ).toBe(true);
  });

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
