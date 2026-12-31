import { describe, expect, it } from 'vitest';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { navDrawerSchema } from './nav-drawer';

const makeNavDrawer = (): Settings<'nav-drawer'> => ({
  kind: 'nav-drawer',
  ariaDrawer: 'Navegación',
  ariaNav: 'Principal',
  ariaClose: 'Cerrar menú',
  cartLabel: 'Carrito',
});

describe('navDrawerSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(navDrawerSchema().parse(makeNavDrawer())).toEqual(makeNavDrawer());
  });

  it.each(['cartLabel'])('requires %s, and refuses it empty', (key) => {
    const file: Record<string, unknown> = { ...makeNavDrawer() };
    expect(navDrawerSchema().safeParse({ ...file, [key]: '' }).success).toBe(
      false,
    );
    delete file[key];
    expect(navDrawerSchema().safeParse(file).success).toBe(false);
  });

  it.each(['ariaDrawer', 'ariaNav', 'ariaClose'] as const)(
    'refuses %s empty, and gives it its default when the file leaves it out',
    (key) => {
      const file: Record<string, unknown> = { ...makeNavDrawer() };
      expect(navDrawerSchema().safeParse({ ...file, [key]: '' }).success).toBe(
        false,
      );
      delete file[key];
      expect(navDrawerSchema().parse(file)[key]).toBe(
        TEXT_DEFAULTS.settings['nav-drawer'][key],
      );
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(navDrawerSchema())).toEqual([]);
    expect(undescribedFields(navDrawerSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(navDrawerSchema().shape.cartLabel.meta()).toEqual({
      title: 'Botón: carrito',
      description: 'Texto del botón del menú que abre el carrito.',
    });
    expect(navDrawerSchema('en').shape.cartLabel.meta()).toEqual({
      description: 'Label of the menu button that opens the cart.',
    });
  });
});
