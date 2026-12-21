import type { APIContext } from 'astro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../pages/robots.txt';

/** The route context with only the site address, which is all the endpoint reads. */
function contextFor(site: URL | undefined): APIContext {
  return { site } as unknown as APIContext;
}

describe('robots.txt endpoint', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('answers 200 with plain text that allows every page and names the sitemap', async () => {
    const res = await GET(contextFor(new URL('https://tienda.example')));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(await res.text()).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://tienda.example/sitemap.xml\n',
    );
  });

  it('throws the site address message when the site address is unset', () => {
    expect(() => GET(contextFor(undefined))).toThrow(
      new Error('robots.txt needs the site address: set SITE_URL.'),
    );
  });

  it('disallows every page and names no sitemap in a preview build', async () => {
    vi.stubEnv('WORKERS_CI_BRANCH', 'staging');
    const res = await GET(contextFor(new URL('https://tienda.example')));
    expect(await res.text()).toBe('User-agent: *\nDisallow: /\n');
  });
});
