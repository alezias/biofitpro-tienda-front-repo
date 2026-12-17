import { describe, expect, it } from 'vitest';
import {
  ANNOUNCEMENT,
  CART,
  FOOTER,
  HEADER,
  NAV_DRAWER,
  PRODUCT_CARD,
  SEARCH,
  SITE,
  THANKS_MODAL,
} from './components';

describe('component copy', () => {
  it('re-exports every shell section as a non-empty object', () => {
    for (const section of [
      SITE,
      ANNOUNCEMENT,
      HEADER,
      SEARCH,
      FOOTER,
      THANKS_MODAL,
      CART,
      NAV_DRAWER,
      PRODUCT_CARD,
    ])
      expect(Object.keys(section).length).toBeGreaterThan(0);
  });
});
