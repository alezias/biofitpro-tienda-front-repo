import { describe, expect, it } from 'vitest';
import { TEXT_DEFAULTS } from './content-defaults';
import { headerSchema } from './settings/schemas/header';

describe('content defaults', () => {
  it('keeps the text a file writes, and gives the defaults for the ones it leaves out', () => {
    expect(
      headerSchema().parse({
        kind: 'header',
        nav: [{ label: 'Inicio', href: '/' }],
        whatsappLabel: 'WhatsApp',
        skipLabel: 'Ir al contenido',
      }),
    ).toEqual({
      kind: 'header',
      nav: [{ label: 'Inicio', href: '/' }],
      whatsappLabel: 'WhatsApp',
      skipLabel: 'Ir al contenido',
      aria: TEXT_DEFAULTS.settings.header.aria,
      theme: TEXT_DEFAULTS.settings.header.theme,
    });
  });
});
