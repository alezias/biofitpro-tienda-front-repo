// `tsc` does not read `.astro` files. This declares them as components, so a test can import one
// and render it through the container API.
declare module '*.astro' {
  import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

  const component: AstroComponentFactory;
  export default component;
}

/** Set by astro.config.mjs: true in the CMS preview build. */
declare const __CMS_PREVIEW__: boolean;
