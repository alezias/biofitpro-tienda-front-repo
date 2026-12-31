/**
 * The catalogs kept outside this repository: the one place that registers them. How to remove one or
 * add another: docs/catalog-sources.md.
 */
import { shopifySource } from '../shopify/source';
import type { RemoteSource } from './source';

export const REMOTE_SOURCES: readonly RemoteSource[] = [shopifySource];

/** The source with this name; none for any other name, which means the files of this repository. */
export function remoteSource(name: string): RemoteSource | undefined {
  return REMOTE_SOURCES.find((source) => source.name === name);
}
