import { describe, expect, it } from 'vitest';
import { CART_TEXT_DEFAULTS, TEXT_DEFAULTS } from '../../content-defaults';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { cartSchema } from './cart';

const makeCart = (): Settings<'cart'> => ({
  kind: 'cart',
  title: 'Tu carrito',
  ariaDrawer: 'Carrito de compras',
  clearLabel: 'Vaciar',
  ariaClear: 'Vaciar carrito',
  ariaClose: 'Cerrar carrito',
  ariaRemove: 'Quitar {title} del carrito',
  ariaDecrease: 'Reducir cantidad de {title}',
  ariaIncrease: 'Aumentar cantidad de {title}',
  undoRemoved: 'Se quitó {title}',
  undoCleared: 'Se vació el carrito',
  undoLabel: 'Deshacer',
  priceChanged: 'Cambió el precio: {title} ahora cuesta {price}',
  itemRemoved: 'Se quitó {title}: ya no está disponible',
  emptyLine1: 'Tu carrito está vacío',
  emptyLine2: 'Envío gratis desde {threshold}',
  emptyButtonLabel: 'Ver productos',
  freeShippingDone: '¡Genial! Tu envío es gratis',
  freeShippingRemaining: 'Faltan {remaining} para envío gratis',
  unitPriceLabel: '{price} c/u',
  showSubtotal: false,
  showPaymentNote: true,
  subtotalLabel: 'Subtotal',
  shippingLabel: 'Envío',
  shippingFreeValue: 'Gratis',
  shippingPendingValue: 'Se confirma por WhatsApp',
  totalLabel: 'Total',
  checkoutLabel: 'Enviar pedido por WhatsApp',
  continueLabel: 'Seguir comprando',
  paymentNote:
    'Pago en efectivo, transferencia o tarjeta ({surcharge}% adicional).',
  checkoutPreparing: 'Preparando pedido…',
  checkoutFailedPrefix: 'No se pudo completar el pedido: ',
  checkoutUnavailable: 'El pedido no está disponible en este momento.',
  sentTitle: 'Pedido enviado a WhatsApp',
  sentSummaryMore: 'y {count} más',
  sentBody: 'Por WhatsApp te confirmamos stock, envío y pago.',
  sentReopenLabel: 'Abrir WhatsApp de nuevo',
  sentRestoreLabel: '¿No lo enviaste? Recuperar mi carrito',
  ordersHeading: 'Pedidos anteriores ({count})',
  orderStatusLabel: 'Consultar pedido',
  ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
});

/** A copy of a file without one key, as a file that lacks it would parse. */
const without = (data: object, key: string): object =>
  Object.fromEntries(Object.entries(data).filter(([k]) => k !== key));

describe('cartSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(cartSchema().parse(makeCart())).toEqual(makeCart());
  });

  it('refuses a file that lacks any key, except the texts with a default', () => {
    const data = makeCart();
    const withDefault = new Set([
      ...Object.keys(CART_TEXT_DEFAULTS),
      ...Object.keys(TEXT_DEFAULTS.settings.cart),
    ]);
    const accepted = Object.keys(data).filter(
      (key) => cartSchema().safeParse(without(data, key)).success,
    );
    expect(accepted).toEqual(
      Object.keys(data).filter((key) => withDefault.has(key)),
    );
    expect(cartSchema().parse(without(data, 'undoLabel'))).toEqual(data);
  });

  it('refuses a file without a kind', () => {
    expect(cartSchema().safeParse(without(makeCart(), 'kind')).success).toBe(
      false,
    );
  });

  it.each([
    'checkoutLabel',
    'clearLabel',
    'sentTitle',
    'sentSummaryMore',
    'sentBody',
    'sentReopenLabel',
    'sentRestoreLabel',
    'emptyButtonLabel',
    'ordersHeading',
    'orderStatusLabel',
    'unitPriceLabel',
  ])('requires a cart %s that is not empty', (key) => {
    expect(cartSchema().safeParse({ ...makeCart(), [key]: '' }).success).toBe(
      false,
    );
    expect(cartSchema().safeParse(without(makeCart(), key)).success).toBe(
      false,
    );
  });

  it.each(['ariaClear', 'ariaOrderStatus'] as const)(
    'refuses a cart %s that is empty, and gives it its default when the file leaves it out',
    (key) => {
      expect(cartSchema().safeParse({ ...makeCart(), [key]: '' }).success).toBe(
        false,
      );
      expect(cartSchema().parse(without(makeCart(), key))[key]).toBe(
        TEXT_DEFAULTS.settings.cart[key],
      );
    },
  );

  it.each(['showSubtotal', 'showPaymentNote'])(
    'accepts %s as true or false',
    (key) => {
      for (const value of [true, false]) {
        expect(
          cartSchema().safeParse({ ...makeCart(), [key]: value }).success,
        ).toBe(true);
      }
    },
  );

  it.each(['showSubtotal', 'showPaymentNote'])(
    'requires %s, as a yes/no value',
    (key) => {
      expect(cartSchema().safeParse(without(makeCart(), key)).success).toBe(
        false,
      );
      for (const value of ['true', 'sí', 1, null, '']) {
        expect(
          cartSchema().safeParse({ ...makeCart(), [key]: value }).success,
        ).toBe(false);
      }
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(cartSchema())).toEqual([]);
    expect(undescribedFields(cartSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(cartSchema().shape.title.meta()).toEqual({
      title: 'Título del carrito',
      description: 'Título del panel del carrito.',
    });
    expect(cartSchema('en').shape.title.meta()).toEqual({
      description: 'Heading of the cart drawer.',
    });
  });
});
