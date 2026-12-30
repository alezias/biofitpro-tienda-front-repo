import { describe, expect, it } from 'vitest';
import type { Page } from './index';
import { questionAnchorsOf } from './question-anchors';

describe('questionAnchorsOf', () => {
  const question = (anchor: string | undefined) => ({
    question: 'Q',
    answer: 'A',
    anchor,
  });
  const sections = [
    { type: 'hero' },
    {
      type: 'faq',
      hidden: false,
      items: [question('faq-pagos'), question(undefined), question('')],
    },
    { type: 'faq', hidden: true, items: [question('faq-envios')] },
  ] as unknown as Pick<Page<'home'>, 'sections'>['sections'];

  it('takes the anchors of the shown questions, and of every question with one', () => {
    expect(questionAnchorsOf({ sections })).toEqual({
      shown: new Set(['faq-pagos']),
      all: new Set(['faq-pagos', 'faq-envios']),
    });
  });
});
