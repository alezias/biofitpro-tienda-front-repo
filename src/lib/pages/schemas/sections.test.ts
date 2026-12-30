import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import {
  otherPageHelp,
  sectionKit,
  sectionRules,
  TYPED_REFS,
} from './sections';

const image = () => z.string();

const kit = () =>
  sectionKit(image, 'en', TYPED_REFS, otherPageHelp('/pagina/'));

describe('sectionKit', () => {
  it('offers every section type of the home page but the hero, in order', () => {
    expect(
      kit().shared.map((schema) => schema.shape.type.safeParse('faq').success),
    ).toEqual([false, false, false, false, false, true, false, false]);
    expect(kit().shared).toHaveLength(8);
  });

  it('names the address of the page in the help of the anchor', () => {
    expect(kit().section('x').shape.anchor.description).toContain(
      '(/pagina/#name)',
    );
  });
});

describe('sectionRules', () => {
  const issuesOf = (sections: { type: string; anchor?: string }[]) =>
    z
      .array(z.object({ type: z.string(), anchor: z.string().optional() }))
      .superRefine(sectionRules('en'))
      .safeParse(sections).error?.issues ?? [];

  it('asks no main section of a page that has none', () => {
    expect(issuesOf([{ type: 'faq' }])).toEqual([]);
  });

  it('refuses an anchor used twice', () => {
    expect(
      issuesOf([
        { type: 'faq', anchor: 'a' },
        { type: 'offers', anchor: 'a' },
      ]).map((issue) => issue.path),
    ).toEqual([[1, 'anchor']]);
  });
});
