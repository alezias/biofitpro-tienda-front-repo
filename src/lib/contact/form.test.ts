import { describe, expect, it } from 'vitest';
import { whatsapp } from '../settings';
import { type ContactField, contactRequest } from './form';

const settings = {
  phone: whatsapp.phone,
  contactTemplate: whatsapp.contactTemplate,
};

const makeInput = () => ({
  name: 'José Muñoz',
  phone: '0991234567',
  message: '¿Tienen envíos a Cuenca? Año nuevo',
});

describe('contactRequest', () => {
  it('fills the contact template with accents and opens the store chat', () => {
    const text =
      '¡Hola BioFitPro! Soy José Muñoz (0991234567). ¿Tienen envíos a Cuenca? Año nuevo';
    expect(contactRequest(makeInput(), settings)).toEqual({
      ok: true,
      url: `https://wa.me/${whatsapp.phone}?text=${encodeURIComponent(text)}`,
    });
  });

  it('trims the fields before filling the template', () => {
    expect(
      contactRequest(
        { name: '  Ana  ', phone: ' 0991234567 ', message: ' Hola ' },
        settings,
      ),
    ).toEqual({
      ok: true,
      url: `https://wa.me/${whatsapp.phone}?text=${encodeURIComponent('¡Hola BioFitPro! Soy Ana (0991234567). Hola')}`,
    });
  });

  it('keeps braces in the typed text as they are', () => {
    const input = { ...makeInput(), message: 'Tengo {phone} y {name}' };
    expect(contactRequest(input, settings)).toEqual({
      ok: true,
      url: `https://wa.me/${whatsapp.phone}?text=${encodeURIComponent('¡Hola BioFitPro! Soy José Muñoz (0991234567). Tengo {phone} y {name}')}`,
    });
  });

  it.each<[ContactField]>([['name'], ['phone'], ['message']])(
    'refuses an empty %s',
    (field) => {
      const input = { ...makeInput(), [field]: '' };
      expect(contactRequest(input, settings)).toEqual({
        ok: false,
        missing: [field],
      });
    },
  );

  it.each<[ContactField]>([['name'], ['phone'], ['message']])(
    'refuses a %s that holds only spaces',
    (field) => {
      const input = { ...makeInput(), [field]: '  \t ' };
      expect(contactRequest(input, settings)).toEqual({
        ok: false,
        missing: [field],
      });
    },
  );

  it('lists every empty field in form order', () => {
    expect(
      contactRequest({ name: '', phone: ' ', message: '' }, settings),
    ).toEqual({
      ok: false,
      missing: ['name', 'phone', 'message'],
    });
  });
});
