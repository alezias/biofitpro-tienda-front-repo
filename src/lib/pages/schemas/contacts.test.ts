import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { contactsSchema } from './contacts';

const link = { label: 'Instagram', href: 'https://instagram.com' };

const makeContacts = () => ({
  meta: {},
  title: 'Contacto',
  text: 'Escríbenos',
  cards: {
    email: {
      title: 'Correo',
      address: 'hola@example.com',
      note: 'Respondemos hoy',
    },
    warehouse: { title: 'Dirección', lines: ['Calle 1', 'Quito'] },
    elsewhere: { title: 'Redes', links: [link] },
  },
  form: {
    nameLabel: 'Nombre',
    namePlaceholder: 'Ana',
    emailLabel: 'Correo',
    emailPlaceholder: 'ana@example.com',
    messageLabel: 'Mensaje',
    messagePlaceholder: 'Hola',
    submitLabel: 'Enviar',
    demoNote: 'Nota',
  },
});

describe('contactsSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(contactsSchema().parse(makeContacts())).toEqual(makeContacts());
  });

  it.each(['meta', 'title', 'text', 'cards', 'form'])('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeContacts() };
    delete file[key];
    expect(contactsSchema().safeParse(file).success).toBe(false);
  });

  it('requires the three contact cards', () => {
    const cards = { ...makeContacts().cards } as Record<string, unknown>;
    delete cards.warehouse;
    expect(
      contactsSchema().safeParse({ ...makeContacts(), cards }).success,
    ).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(contactsSchema())).toEqual([]);
  });
});
