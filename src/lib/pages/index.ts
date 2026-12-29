/**
 * Page copy from src/content/pages/<name>.yaml: the `pages` collection, whose
 * schema is a discriminated union on `template` (see ./schema.ts).
 */

import { type CollectionEntry, getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { checkStoreValueTexts } from '../settings';

export { fill } from '../text';

type PageData = CollectionEntry<'pages'>['data'];
export type PageName = PageData['template'];
export type Page<N extends PageName> = Extract<PageData, { template: N }>;

/** Loads the copy of one page: the file src/content/pages/<name>.yaml, whose `template` must be <name>. */
export async function getPage<N extends PageName>(name: N): Promise<Page<N>> {
  const entry = await getEntry('pages', name);
  if (!entry)
    throw new Error(`Missing page copy: src/content/pages/${name}.yaml`);
  if (entry.data.template !== name) {
    throw new Error(
      `src/content/pages/${name}.yaml has template "${entry.data.template}"; it must be "${name}".`,
    );
  }
  await checkStoreValueTexts(`src/content/pages/${name}.yaml`, entry.data);
  return entry.data as Page<N>;
}

/** The URL of an image field: Astro's ImageMetadata, or a plain path/URL. */
export function imageSrc(src: { src: string } | string): string {
  return typeof src === 'string' ? src : src.src;
}

/** True for Astro's image metadata (width and height included), as opposed to a plain path or URL. */
export function isImageMetadata(
  src: { src: string } | string,
): src is ImageMetadata {
  return (
    typeof src === 'object' &&
    src !== null &&
    'width' in src &&
    Number.isFinite(src.width) &&
    'height' in src &&
    Number.isFinite(src.height)
  );
}
