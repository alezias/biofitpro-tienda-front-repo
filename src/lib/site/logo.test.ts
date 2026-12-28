import type { ImageMetadata } from 'astro';
import { describe, expect, it } from 'vitest';
import { DARK_LOGO, darkLogoIn } from './logo';

const PICTURE: ImageMetadata = {
  src: '/_astro/logo-dark.abc123.png',
  width: 408,
  height: 312,
  format: 'png',
};

describe('darkLogoIn', () => {
  it('takes the one picture the glob found', () => {
    expect(
      darkLogoIn({ '../../assets/site/logo-dark.png': { default: PICTURE } }),
    ).toBe(PICTURE);
  });

  it('has no dark logo when the store has no file', () => {
    expect(darkLogoIn({})).toBeUndefined();
  });
});

describe('DARK_LOGO', () => {
  it('is empty for BioFitPro, which keeps its one logo', () => {
    expect(DARK_LOGO).toBeUndefined();
  });
});
