import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { contactsSchema } from './contacts';

const image = () => z.string();

const makeHeading = () => ({
  type: 'heading',
  eyebrow: 'Contacto',
  headline: 'Hablemos de tu *pedido*',
  lead: 'Escríbenos por WhatsApp.',
});

const makeContact = () => ({
  type: 'contact',
  cards: {
    whatsapp: {
      label: 'WhatsApp',
      helper: 'Respondemos pedidos y dudas',
      prefill: '¡Hola {store}!',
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
    errors: { message: 'Escribe tu mensaje.' },
  },
});

const makeMap = () => ({
  type: 'map',
  title: 'Mapa de ubicación de BioFitPro',
  fallback: 'Mapa de ubicación · {city}',
  directions: 'Cómo llegar',
});

const makeContacts = () => ({
  meta: {},
  sections: [makeHeading(), makeContact(), makeMap()],
});

const parse = (sections: unknown[]) =>
  contactsSchema(image).safeParse({ ...makeContacts(), sections });

describe('contactsSchema', () => {
  it('parses a complete file, with the default of the hidden switch on each section that has one', () => {
    const contact = makeContact();
    const map = makeMap();
    expect(contactsSchema(image).parse(makeContacts())).toEqual({
      meta: {},
      sections: [
        makeHeading(),
        { ...contact, hidden: false },
        { ...map, hidden: false },
      ],
    });
  });

  it('requires the heading, which holds the main title', () => {
    const result = parse([makeContact(), makeMap()]);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain('"Encabezado"');
  });

  it('refuses a second heading', () => {
    expect(parse([makeHeading(), makeContact(), makeHeading()]).success).toBe(
      false,
    );
  });

  it('gives the heading no hidden switch, so a file that carries one loses it', () => {
    const [heading] = contactsSchema(image).parse({
      ...makeContacts(),
      sections: [{ ...makeHeading(), hidden: true }, makeContact()],
    }).sections;
    expect(heading).not.toHaveProperty('hidden');
  });

  it('accepts the map without a section, and refuses a second map', () => {
    expect(parse([makeHeading(), makeContact()]).success).toBe(true);
    const second = parse([makeHeading(), makeContact(), makeMap(), makeMap()]);
    expect(second.success).toBe(false);
    expect(second.error?.issues.map((issue) => issue.path)).toEqual([
      ['sections', 3, 'type'],
    ]);
  });

  it('refuses a hidden second map too: the repeat is refused whatever its switch says', () => {
    const second = parse([
      makeHeading(),
      makeContact(),
      makeMap(),
      { ...makeMap(), hidden: true },
    ]);
    expect(second.success).toBe(false);
    expect(second.error?.issues.map((issue) => issue.path)).toEqual([
      ['sections', 3, 'type'],
    ]);
  });

  it('refuses a second contact section, so the page never draws two forms', () => {
    const second = parse([
      makeHeading(),
      makeContact(),
      makeContact(),
      makeMap(),
    ]);
    expect(second.success).toBe(false);
    expect(second.error?.issues.map((issue) => issue.path)).toEqual([
      ['sections', 2, 'type'],
    ]);
  });

  it('refuses a hidden second contact section too', () => {
    const second = parse([
      makeHeading(),
      makeContact(),
      { ...makeContact(), hidden: true },
    ]);
    expect(second.success).toBe(false);
    expect(second.error?.issues.map((issue) => issue.path)).toEqual([
      ['sections', 2, 'type'],
    ]);
  });

  it('accepts one contact section, shown or hidden', () => {
    expect(
      parse([makeHeading(), { ...makeContact(), hidden: true }, makeMap()])
        .success,
    ).toBe(true);
    expect(parse([makeHeading(), makeContact(), makeMap()]).success).toBe(true);
  });

  it('says a repeated contact section in Spanish, and in English for the English schema', () => {
    const sections = [makeHeading(), makeContact(), makeContact()];
    const es = contactsSchema(image, 'es').safeParse({
      ...makeContacts(),
      sections,
    });
    expect(es.error?.issues[0]?.message).toBe(
      'La sección "Contacto" ya está en la página y va una sola vez. Quita esta.',
    );
    const en = contactsSchema(image, 'en').safeParse({
      ...makeContacts(),
      sections,
    });
    expect(en.error?.issues[0]?.message).toBe(
      'The "Contact" section is already on the page and goes once. Remove this one.',
    );
  });

  it('refuses another section that takes the anchor of the map', () => {
    const contact = { ...makeContact(), anchor: 'mapa' };
    const result = parse([makeHeading(), contact, makeMap()]);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['sections', 1, 'anchor']);
  });

  it('requires the WhatsApp card to have a prefilled text', () => {
    const contact = makeContact();
    const whatsapp: Record<string, unknown> = { ...contact.cards.whatsapp };
    delete whatsapp.prefill;
    expect(
      parse([
        makeHeading(),
        { ...contact, cards: { ...contact.cards, whatsapp } },
        makeMap(),
      ]).success,
    ).toBe(false);
  });

  it('requires the map to have a directions label', () => {
    const map: Record<string, unknown> = { ...makeMap() };
    delete map.directions;
    expect(parse([makeHeading(), makeContact(), map]).success).toBe(false);
  });

  it('no longer holds a phone field on the form', () => {
    const contact = makeContact();
    const form = { ...contact.form, phoneLabel: 'WhatsApp' };
    const result = parse([makeHeading(), { ...contact, form }, makeMap()]);
    expect(result.success).toBe(true);
    const parsed = result.data?.sections[1];
    expect(
      parsed?.type === 'contact' && Object.keys(parsed.form),
    ).not.toContain('phoneLabel');
  });

  it('describes every field', () => {
    expect(undescribedFields(contactsSchema(image))).toEqual([]);
  });
});
