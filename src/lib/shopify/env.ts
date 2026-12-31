/**
 * The environment variables of the Shopify module. Keys are written out literally so Vite can inline
 * them: the two PUBLIC_ values also reach the browser.
 */
import { processEnv } from '../commerce/process-env';

/** What a build reads. `import.meta.env` is undefined in plain Node. */
export function shopifyEnv(): {
  domain: string;
  token: string;
  endpoint?: string;
} {
  const domain =
    processEnv().PUBLIC_SHOPIFY_DOMAIN ||
    import.meta.env?.PUBLIC_SHOPIFY_DOMAIN ||
    '';
  const token =
    processEnv().PUBLIC_SHOPIFY_STOREFRONT_TOKEN ||
    import.meta.env?.PUBLIC_SHOPIFY_STOREFRONT_TOKEN ||
    '';
  // Full GraphQL URL override, for tests against a local fixture server or a proxy.
  const endpoint =
    processEnv().SHOPIFY_STOREFRONT_ENDPOINT ||
    import.meta.env?.SHOPIFY_STOREFRONT_ENDPOINT ||
    undefined;
  return { domain, token, endpoint };
}

/** What the browser reads: the values the build wrote into its script. */
export function shopifyBrowserEnv(): { domain: string; token: string } {
  return {
    domain: import.meta.env.PUBLIC_SHOPIFY_DOMAIN ?? '',
    token: import.meta.env.PUBLIC_SHOPIFY_STOREFRONT_TOKEN ?? '',
  };
}
