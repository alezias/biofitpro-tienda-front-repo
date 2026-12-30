/**
 * The order of the information pages and the list beside each one. Pure, so the build and the tests share it.
 */

/** How many other pages the list beside a page holds at most. */
const MORE_HELP_MAX = 5;

/** What the order and the list read from a page. */
export interface ListedPage {
  readonly id: string;
  readonly order?: number;
  readonly draft: boolean;
}

/** The lowest `order` first. A page with no number goes before the numbered ones; ties go by file name. */
export function byPageOrder(a: ListedPage, b: ListedPage): number {
  const first = a.order ?? Number.NEGATIVE_INFINITY;
  const second = b.order ?? Number.NEGATIVE_INFINITY;
  if (first !== second) return first < second ? -1 : 1;
  return a.id.localeCompare(b.id);
}

/** The other shown pages beside the page `current`: at most `MORE_HELP_MAX`, by order. */
export function moreHelp<T extends ListedPage>(
  pages: readonly T[],
  current: string,
): T[] {
  return pages
    .filter((page) => !page.draft && page.id !== current)
    .sort(byPageOrder)
    .slice(0, MORE_HELP_MAX);
}
