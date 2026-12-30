/**
 * The anchors of the home page's questions, which a menu or help link may name (/#name). Kept apart from the
 * links module, which stays free of the pages, so the settings can be read without importing them.
 */
import type { QuestionAnchors } from '../site/links';
import type { Page } from './index';

/** The anchors of the home page's questions. A question with no anchor has no link to open, so it is not in them. */
export function questionAnchorsOf(
  home: Pick<Page<'home'>, 'sections'>,
): QuestionAnchors {
  const all = new Set<string>();
  const shown = new Set<string>();
  for (const section of home.sections) {
    if (section.type !== 'faq') continue;
    for (const item of section.items) {
      if (!item.anchor) continue;
      all.add(item.anchor);
      if (!section.hidden) shown.add(item.anchor);
    }
  }
  return { shown, all };
}
