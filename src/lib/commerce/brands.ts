/**
 * The brands of the catalog, for the brand chips on the Nosotros page. Each brand is trimmed,
 * empty names are dropped, and names that differ only in letter case count once (the first
 * spelling wins). The result is sorted in Spanish order.
 */
export function distinctBrands(
  brands: readonly (string | undefined)[],
): string[] {
  const byKey = new Map<string, string>();
  for (const brand of brands) {
    const name = brand?.trim() ?? '';
    const key = name.toLocaleLowerCase('es');
    if (name !== '' && !byKey.has(key)) byKey.set(key, name);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'es'));
}
