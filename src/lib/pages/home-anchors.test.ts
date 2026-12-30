import { describe, expect, it } from 'vitest';
import type { Page } from './index';
import { homeAnchorsOf } from './home-anchors';

describe('homeAnchorsOf', () => {
  const question = (anchor: string | undefined) => ({
    question: 'Q',
    answer: 'A',
    anchor,
  });
  const sections = [
    { type: 'hero', hidden: false, anchor: 'inicio' },
    { type: 'featured', hidden: true, anchor: 'destacados' },
    {
      type: 'faq',
      hidden: false,
      anchor: 'preguntas',
      items: [question('faq-pagos'), question(undefined), question('')],
    },
    {
      type: 'faq',
      hidden: true,
      anchor: 'otras',
      items: [question('faq-envios')],
    },
  ] as unknown as Pick<Page<'home'>, 'sections'>['sections'];

  it('takes the anchors of the visible sections and of the visible questions that have one', () => {
    expect(homeAnchorsOf({ sections })).toEqual(
      new Set(['inicio', 'preguntas', 'faq-pagos']),
    );
  });
});
