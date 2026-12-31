/**
 * Which catalog and which checkout the build uses, from environment variables that work in every place
 * this code runs:
 * - Astro/Vite (pages, content.config.ts): `.env` values arrive on `import.meta.env`.
 * - Plain Node (CLI env vars, or a tool that bundles content.config.ts on its own,
 *   such as a CMS reading the schemas): `import.meta.env` is undefined there, so
 *   every read is optional and `process.env` is checked as well.
 * Keys are written out literally so Vite can inline them.
 */
import { processEnv } from './process-env';
import { REMOTE_SOURCES, remoteSource } from './sources';

/** `content` (the files of this repository) or the name of a source in ./sources.ts. */
export function commerceProviderName(): string {
  const raw =
    processEnv().COMMERCE_PROVIDER ||
    import.meta.env?.COMMERCE_PROVIDER ||
    'content';
  // Any other value is the repository's own catalog; `mock` was its name once.
  return remoteSource(raw)?.name ?? 'content';
}

/**
 * CHECKOUT_PROVIDER picks how the cart is turned into an order:
 *   whatsapp  a wa.me link with the order prefilled (src/content/settings/whatsapp.yaml)
 *   none      no checkout: the cart says that checkout is not available
 *   the checkout of a source in ./sources.ts, which needs that source as the catalog
 * Unset: the catalog source's own checkout if it has one, whatsapp otherwise (this store orders by WhatsApp).
 */
export function checkoutProviderName(): string {
  const raw =
    processEnv().CHECKOUT_PROVIDER || import.meta.env?.CHECKOUT_PROVIDER || '';
  const commerce = commerceProviderName();
  if (raw === 'whatsapp' || raw === 'none') return raw;
  const own = remoteSource(commerce)?.checkout?.name;
  if (!raw) return own ?? 'whatsapp';
  if (raw === own) return raw;
  const owner = REMOTE_SOURCES.find((source) => source.checkout?.name === raw);
  if (owner) {
    throw new Error(
      `CHECKOUT_PROVIDER=${raw} needs COMMERCE_PROVIDER=${owner.name}: ${owner.checkout?.reason}`,
    );
  }
  const names = REMOTE_SOURCES.flatMap((source) => source.checkout?.name ?? []);
  throw new Error(
    `Unknown CHECKOUT_PROVIDER "${raw}": use ${[...names, 'whatsapp'].join(', ')} or none.`,
  );
}
