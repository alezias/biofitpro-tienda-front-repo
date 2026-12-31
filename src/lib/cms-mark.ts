/**
 * The marks the site's CMS reads in its preview, for what a click cannot find by itself: a formatted price, a
 * count, a text drawn by a script. `data-cms` names a field as `<collection>/<document>#<field>`, or `none`
 * for a value the site works out. A build outside the preview carries no mark, and neither does a catalog
 * kept elsewhere (./commerce/sources.ts), whose products the CMS does not edit.
 */
import { commerceProviderName } from './commerce/env';

/** True in the CMS preview of a catalog that lives in this repository. */
export function cmsMarksOn(): boolean {
  return (
    Boolean(import.meta.env.CMS_PREVIEW) && commerceProviderName() === 'content'
  );
}

/** The attribute to spread on an element: empty when marks are off. */
export function cmsMark(mark: string): { 'data-cms'?: string } {
  return cmsMarksOn() ? { 'data-cms': mark } : {};
}
