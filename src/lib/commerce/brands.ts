import { LANGUAGE } from '../locale';

/**
 * The brands of the catalog, for the brand chips on the Nosotros page. Each name is trimmed and
 * put in Unicode NFC form, and empty names are dropped. Names that differ only in letter case
 * count once: the spelling that sorts first by code unit is kept, so the result does not depend
 * on the order of the products. Names that differ by an accent are different brands. The result
 * is sorted in Spanish order.
 */
export function distinctBrands(
  brands: readonly (string | undefined)[],
): string[] {
  const names = brands
    .map((brand) => (brand ?? '').trim().normalize('NFC'))
    .filter((name) => name !== '')
    .sort();
  const byKey = new Map<string, string>();
  for (const name of names) {
    const key = name.toLocaleLowerCase(LANGUAGE);
    if (!byKey.has(key)) byKey.set(key, name);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, LANGUAGE));
}
