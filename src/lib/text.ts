/** Fills `{name}` placeholders in copy: fill('Add {title} to cart', { title: 'Tee' }). Safe in client scripts. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
