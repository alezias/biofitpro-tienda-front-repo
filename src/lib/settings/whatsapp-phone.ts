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

/** The field that holds that number, as the site's CMS names it. */
export function whatsAppPhoneField(whatsapp: {
  readonly phone?: string | undefined;
}): string {
  return whatsapp.phone ? 'settings/whatsapp#phone' : 'settings/store#phone';
}

/**
 * The number that receives the orders sent from a preview when the settings name no test number, so that an
 * order reaches the store from a preview only when the owner wrote the store's number as the test one.
 */
export const TEST_WHATSAPP_PHONE = '593986424406';

/**
 * Throws when a live build would show the test number as the store's phone. The contact page shows that
 * phone even when the WhatsApp settings name another number for the orders, so it is checked on its own.
 * The message is in Spanish, then in English.
 */
export function assertLiveStorePhone(phone: string): void {
  if (phone !== TEST_WHATSAPP_PHONE) return;
  throw new Error(
    [
      `El sitio en vivo no puede mostrar el número de prueba ${phone}. Ponga el número de la tienda en src/content/settings/store.yaml (phone).`,
      `The live site cannot show the test number ${phone}. Set the store's number in src/content/settings/store.yaml (phone).`,
    ].join('\n'),
  );
}

/**
 * The number this build puts behind every WhatsApp button: on a preview the test number of the settings,
 * or the constant above when that is empty; else the resolved one. No number stays no number, so a preview still shows that it is missing. A production build that
 * resolves to the test number throws: the build fails and the version already published stays up.
 */
export function whatsAppPhoneForBuild(
  phone: string,
  testPhone: string | undefined,
  build: { readonly preview: boolean; readonly production: boolean },
): string {
  if (build.preview && phone) return testPhone || TEST_WHATSAPP_PHONE;
  if (build.production && phone === TEST_WHATSAPP_PHONE) {
    throw new Error(
      `The live site cannot send its orders to the test WhatsApp number ${TEST_WHATSAPP_PHONE}. Set the store's number in src/content/settings/store.yaml or whatsapp.yaml (phone).`,
    );
  }
  return phone;
}
