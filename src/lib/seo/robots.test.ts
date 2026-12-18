import { describe, expect, it } from 'vitest';
import { robotsTxt } from './robots';

describe('robotsTxt', () => {
  it('allows every page and names the sitemap by its absolute address', () => {
    expect(robotsTxt(new URL('https://tienda.example'))).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://tienda.example/sitemap.xml\n',
    );
  });

  it('names the sitemap at the origin, even when the site address has a path', () => {
    expect(robotsTxt(new URL('https://tienda.example/base/'))).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://tienda.example/sitemap.xml\n',
    );
  });
});
