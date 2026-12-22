import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { contactsSchema } from './contacts';

const makeContacts = () => ({
  meta: {},
  eyebrow: 'Contacto',
  headline: 'Hablemos de tu *pedido*',
  lead: 'Escríbenos por WhatsApp.',
  cards: {
    whatsapp: {
      label: 'WhatsApp',
      helper: 'Respondemos pedidos y dudas',
      prefill: '¡Hola BioFitPro!',
    },
    phone: { label: 'Teléfono', helper: 'Llamadas y mensajes' },
    address: { label: 'Dirección' },
    hours: { label: 'Horario', helper: 'Escríbenos y te respondemos' },
    tiktok: { label: 'TikTok', helper: 'Novedades y combos' },
    instagram: { label: 'Instagram', helper: 'Fotos y promociones' },
  },
  form: {
    title: 'Envíanos un mensaje',
    nameLabel: 'Nombre (opcional)',
    namePlaceholder: 'Tu nombre',
    messageLabel: 'Mensaje',
    messagePlaceholder: 'Cuéntanos qué necesitas',
    submitLabel: 'Enviar por WhatsApp',
    note: 'Se abrirá WhatsApp con tu mensaje listo para enviar.',
    errors: {
      message: 'Escribe tu mensaje.',
    },
  },
  map: {
    title: 'Mapa de ubicación de BioFitPro',
    fallback: 'Mapa de ubicación · Quito, Ecuador',
    directions: 'Cómo llegar',
  },
});

describe('contactsSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(contactsSchema().parse(makeContacts())).toEqual(makeContacts());
  });

  it.each(['meta', 'eyebrow', 'headline', 'lead', 'cards', 'form', 'map'])(
    'requires %s',
    (key) => {
      const file: Record<string, unknown> = { ...makeContacts() };
      delete file[key];
      expect(contactsSchema().safeParse(file).success).toBe(false);
    },
  );

  it.each(['whatsapp', 'phone', 'address', 'hours', 'tiktok', 'instagram'])(
    'requires the %s card',
    (key) => {
      const cards: Record<string, unknown> = { ...makeContacts().cards };
      delete cards[key];
      expect(
        contactsSchema().safeParse({ ...makeContacts(), cards }).success,
      ).toBe(false);
    },
  );

  it('requires the WhatsApp card to have a prefilled text', () => {
    const whatsapp: Record<string, unknown> = {
      ...makeContacts().cards.whatsapp,
    };
    delete whatsapp.prefill;
    expect(
      contactsSchema().safeParse({
        ...makeContacts(),
        cards: { ...makeContacts().cards, whatsapp },
      }).success,
    ).toBe(false);
  });

  it('requires the map to have a directions label', () => {
    const map: Record<string, unknown> = { ...makeContacts().map };
    delete map.directions;
    expect(contactsSchema().safeParse({ ...makeContacts(), map }).success).toBe(
      false,
    );
  });

  it('requires the error text of the message field', () => {
    const form = { ...makeContacts().form, errors: {} };
    expect(
      contactsSchema().safeParse({ ...makeContacts(), form }).success,
    ).toBe(false);
  });

  it('no longer holds a phone field or the error texts of fields that may stay empty', () => {
    const form = {
      ...makeContacts().form,
      phoneLabel: 'WhatsApp',
      phonePlaceholder: '09XXXXXXXX',
      errors: { name: 'Escribe tu nombre.', phone: 'Falta', message: 'Falta' },
    };
    const parsed = contactsSchema().parse({ ...makeContacts(), form });
    expect(Object.keys(parsed.form)).not.toContain('phoneLabel');
    expect(Object.keys(parsed.form)).not.toContain('phonePlaceholder');
    expect(Object.keys(parsed.form.errors)).toEqual(['message']);
  });

  it('describes every field', () => {
    expect(undescribedFields(contactsSchema())).toEqual([]);
  });
});
