import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import ContactForm from './ContactForm.astro';

const state = vi.hoisted(() => ({ phone: '593986424406' }));

vi.mock('../../lib/settings', () => ({
  getWhatsApp: async () => ({
    phone: state.phone,
    contactTemplate: '¡Hola Marca! Soy {name}. {message}',
    contactTemplateNoName: '¡Hola Marca! {message}',
  }),
}));

const COPY = {
  title: 'Envíanos un mensaje',
  nameLabel: 'Nombre (opcional)',
  namePlaceholder: 'Tu nombre',
  messageLabel: 'Mensaje',
  messagePlaceholder: 'Cuéntanos qué necesitas',
  submitLabel: 'Enviar por WhatsApp',
  note: 'Se abrirá WhatsApp.',
  errors: { message: 'Escribe tu mensaje.' },
};

const render = async (): Promise<string> =>
  (await AstroContainer.create()).renderToString(ContactForm, {
    props: { copy: COPY },
  });

/** The opening tag of the first element whose attributes match `attribute`. */
function openingTag(html: string, attribute: RegExp): string {
  const tag = [...html.matchAll(/<[a-z][^>]*>/g)].find((m) =>
    attribute.test(m[0]),
  );
  if (!tag) throw new Error(`no element matches ${attribute}`);
  return tag[0];
}

describe('the contact form', () => {
  it('asks for no number: it has a name and a message and no phone field', async () => {
    const html = await render();
    expect(html).not.toContain('type="tel"');
    expect(html).not.toContain('name="phone"');
    expect(html).not.toContain('contact-phone');
    expect(html).toContain('name="name"');
    expect(html).toContain('<textarea');
  });

  it('marks the message as required and leaves the name optional', async () => {
    const html = await render();
    expect(openingTag(html, /name="message"/)).toContain('required');
    expect(openingTag(html, /name="name"/)).not.toContain('required');
    expect(html).toContain('Nombre (opcional)');
  });

  it('has an error text for the message only', async () => {
    const html = await render();
    expect(html.match(/data-error-for="/g)).toHaveLength(1);
    expect(openingTag(html, /data-error-for="message"/)).toContain('hidden');
    expect(html).toContain('Escribe tu mensaje.');
  });

  it('hands the script the store number and both templates', async () => {
    const form = openingTag(await render(), /^<form /);
    expect(form).toContain('data-phone="593986424406"');
    expect(form).toContain(
      'data-contact-template="¡Hola Marca! Soy {name}. {message}"',
    );
    expect(form).toContain(
      'data-contact-template-no-name="¡Hola Marca! {message}"',
    );
  });

  it('disables the button when there is no store number', async () => {
    state.phone = '';
    const html = await render();
    state.phone = '593986424406';
    expect(openingTag(html, /type="submit"/)).toContain('disabled');
  });
});
