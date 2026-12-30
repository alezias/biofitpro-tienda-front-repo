/**
 * The anchors the home page draws: the ids of its visible sections and of the visible questions that have one.
 * A menu or help link to `/#name` goes to that element only when the home page draws it. Kept apart from the
 * links module, which stays free of the pages, so the settings can be read without importing them.
 */
import type { Page } from './index';

/** The ids of the elements the home page draws now. A hidden section is not drawn, so neither are its questions. */
export function homeAnchorsOf(
  home: Pick<Page<'home'>, 'sections'>,
): ReadonlySet<string> {
  const anchors = new Set<string>();
  for (const section of home.sections) {
    if (section.hidden) continue;
    if (section.anchor) anchors.add(section.anchor);
    if (section.type !== 'faq') continue;
    for (const item of section.items) {
      if (item.anchor) anchors.add(item.anchor);
    }
  }
  return anchors;
}
