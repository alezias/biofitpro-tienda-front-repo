import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { phoneSchema, whatsappSchema } from './whatsapp';

const makeWhatsapp = (): Settings<'whatsapp'> => ({
  kind: 'whatsapp',
  phone: '593986424406',
  header: '¡Hola BioFitPro! Quiero hacer este pedido:',
  orderRefTemplate: 'Pedido: {ref}',
  orderStatusTemplate:
    '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
  orderStatusDetailHeading: 'Detalle del pedido:',
  greetingTemplate: '¡Hola BioFitPro! Quiero hacer un pedido.',
  lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
  lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío: gratis (compra desde {threshold})',
  shippingPendingNote: 'Envío: se confirma por WhatsApp',
  contactTemplate: '¡Hola BioFitPro! Soy {name} ({phone}). {message}',
  offersTemplate:
    '¡Hola BioFitPro! Quiero recibir ofertas y combos en este número: {phone}',
  footer: '¡Gracias!',
  missingPhoneMessage:
    'El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.',
});

/** A copy of a file without one key, as a file that lacks it would parse. */
const without = (data: object, key: string): object =>
  Object.fromEntries(Object.entries(data).filter(([k]) => k !== key));

describe('whatsappSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(whatsappSchema().parse(makeWhatsapp())).toEqual(makeWhatsapp());
  });

  it('refuses a file that lacks any one of its keys', () => {
    const data = makeWhatsapp();
    const accepted = Object.keys(data).filter(
      (key) => whatsappSchema().safeParse(without(data, key)).success,
    );
    expect(accepted).toEqual([]);
  });

  it('accepts an empty footer, the one text that may be empty', () => {
    expect(
      whatsappSchema().safeParse({ ...makeWhatsapp(), footer: '' }).success,
    ).toBe(true);
  });

  it('accepts an empty order reference template, which leaves the line out', () => {
    expect(
      whatsappSchema().safeParse({ ...makeWhatsapp(), orderRefTemplate: '' })
        .success,
    ).toBe(true);
  });

  it('requires a status template that is not empty', () => {
    expect(
      whatsappSchema().safeParse({
        ...makeWhatsapp(),
        orderStatusTemplate: '',
      }).success,
    ).toBe(false);
  });

  it('accepts an empty status detail heading, which leaves the line out', () => {
    expect(
      whatsappSchema().safeParse({
        ...makeWhatsapp(),
        orderStatusDetailHeading: '',
      }).success,
    ).toBe(true);
  });

  it('refuses an empty header', () => {
    expect(
      whatsappSchema().safeParse({ ...makeWhatsapp(), header: '' }).success,
    ).toBe(false);
  });

  it('refuses a phone with a plus sign', () => {
    expect(
      whatsappSchema().safeParse({ ...makeWhatsapp(), phone: '+593986424406' })
        .success,
    ).toBe(false);
  });

  it('checks the phone with the exported phone schema', () => {
    expect(phoneSchema.safeParse('593986424406').success).toBe(true);
    expect(phoneSchema.safeParse('1'.repeat(7)).success).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(whatsappSchema())).toEqual([]);
    expect(undescribedFields(whatsappSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(whatsappSchema().shape.footer.meta()).toEqual({
      title: 'Despedida',
      description: 'Última línea del mensaje del pedido. Puede quedar vacía.',
    });
    expect(whatsappSchema('en').shape.footer.meta()).toEqual({
      description: 'Last line of the order message. May be empty.',
    });
  });
});
