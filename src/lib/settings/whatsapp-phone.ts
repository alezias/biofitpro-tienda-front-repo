/**
 * Which number receives the WhatsApp orders. Pure, so the settings reader and the end-to-end support
 * code share one rule: the WhatsApp settings may name their own number; empty or missing means the
 * business phone of the store settings.
 */

/** The WhatsApp number: the one the WhatsApp settings name, or the store's phone when they name none. */
export function resolveWhatsAppPhone(
  whatsapp: { readonly phone?: string },
  store: { readonly phone: string },
): string {
  return whatsapp.phone || store.phone;
}
