// The space between the sections of Contacto. Its own three sit close together; a section it shares with
// Inicio takes the wider space of Nosotros above and below it.
import type { SectionType } from './sections';

const OWN_SECTIONS: readonly SectionType[] = ['heading', 'contact', 'map'];

/** Added to the column's 32 px: 56 px on a phone, 80 px from `sm`. */
const WIDER = 'mt-6 sm:mt-12';

/** The extra space above a section that follows another, or nothing between two of Contacto's own. */
export function contactSpaceAbove(
  previous: SectionType,
  current: SectionType,
): string | undefined {
  const bothOwn =
    OWN_SECTIONS.includes(previous) && OWN_SECTIONS.includes(current);
  return bothOwn ? undefined : WIDER;
}
