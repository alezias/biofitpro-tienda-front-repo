import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Social from './Social.astro';

vi.mock('../../lib/settings', () => ({
  getSettings: async () => ({
    kind: 'site',
    name: 'Marca',
    newTabHint: '(abre pestaña)',
  }),
}));

const COPY = {
  anchor: 'redes',
  eyebrow: 'Redes',
  title: 'Síguenos',
  instagram: {
    name: 'Instagram',
    followLabel: 'Seguir',
    profileLabel: 'Ver perfil',
    posts: [],
  },
  tiktok: {
    name: 'TikTok',
    followLabel: 'Seguir',
    fallbackLabel: 'Ver en TikTok',
  },
};

/** The tags that carry a CMS mark, as `<name> <mark>`, with the card's own tag named `card`. */
async function marks(): Promise<string[]> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Social, {
    props: {
      copy: COPY,
      instagram: { handle: '@ig', url: 'https://www.instagram.com/ig/' },
      tiktok: { handle: '@tt', url: 'https://www.tiktok.com/@tt' },
    },
  });
  return [...html.matchAll(/<([a-z]+)([^>]*) data-cms="([^"]*)"/g)].map(
    ([, name, before, mark]) =>
      `${before?.includes('data-tiktok-card') ? 'card' : name} ${mark}`,
  );
}

describe('the CMS mark of the TikTok card', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("names the store's TikTok account, on the card that TikTok's script leaves in place", async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    expect(await marks()).toEqual(['card settings/store#tiktok']);
  });

  it('is not on the live site', async () => {
    vi.stubEnv('CMS_PREVIEW', '');
    expect(await marks()).toEqual([]);
  });
});
