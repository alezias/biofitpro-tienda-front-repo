import { describe, expect, it } from 'vitest';
import { type ContactField, contactRequest } from './form';

const settings = {
  phone: '593986424406',
  contactTemplate: '¡Hola BioFitPro! Soy {name}. {message}',
  contactTemplateNoName: '¡Hola BioFitPro! {message}',
};

const makeInput = () => ({
  name: 'José Muñoz',
  message: '¿Tienen envíos a Cuenca? Año nuevo',
});

const urlOf = (text: string) =>
  `https://wa.me/${settings.phone}?text=${encodeURIComponent(text)}`;

describe('contactRequest', () => {
  it('fills the contact template with accents and opens the store chat', () => {
    expect(contactRequest(makeInput(), settings)).toEqual({
      ok: true,
      url: urlOf(
        '¡Hola BioFitPro! Soy José Muñoz. ¿Tienen envíos a Cuenca? Año nuevo',
      ),
    });
  });

  it('trims the fields before filling the template', () => {
    expect(
      contactRequest({ name: '  Ana  ', message: ' Hola ' }, settings),
    ).toEqual({ ok: true, url: urlOf('¡Hola BioFitPro! Soy Ana. Hola') });
  });

  it('keeps braces in the typed text as they are', () => {
    const input = { ...makeInput(), message: 'Tengo {phone} y {name}' };
    expect(contactRequest(input, settings)).toEqual({
      ok: true,
      url: urlOf('¡Hola BioFitPro! Soy José Muñoz. Tengo {phone} y {name}'),
    });
  });

  it.each(['', '  \t '])(
    'drops the "Soy" sentence when the name is %j',
    (name) => {
      expect(contactRequest({ name, message: 'Hola' }, settings)).toEqual({
        ok: true,
        url: urlOf('¡Hola BioFitPro! Hola'),
      });
    },
  );

  it.each(['', '  \t '])('refuses a message that is %j', (message) => {
    expect(contactRequest({ name: 'Ana', message }, settings)).toEqual({
      ok: false,
      missing: ['message'],
    });
  });

  it('refuses an empty message even when the name is empty too', () => {
    const missing: ContactField[] = ['message'];
    expect(contactRequest({ name: '', message: ' ' }, settings)).toEqual({
      ok: false,
      missing,
    });
  });
});
