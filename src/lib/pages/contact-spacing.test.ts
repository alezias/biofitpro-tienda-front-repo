import { describe, expect, it } from 'vitest';
import { contactSpaceAbove } from './contact-spacing';

describe('contactSpaceAbove', () => {
  it('adds nothing between two of the sections Contacto owns', () => {
    expect(contactSpaceAbove('heading', 'contact')).toBeUndefined();
    expect(contactSpaceAbove('contact', 'map')).toBeUndefined();
    expect(contactSpaceAbove('map', 'contact')).toBeUndefined();
  });

  it('widens the space above and below a shared section', () => {
    expect(contactSpaceAbove('contact', 'faq')).toBe('mt-6 sm:mt-12');
    expect(contactSpaceAbove('faq', 'map')).toBe('mt-6 sm:mt-12');
  });

  it('widens the space between two shared sections', () => {
    expect(contactSpaceAbove('howToOrder', 'combos')).toBe('mt-6 sm:mt-12');
  });
});
