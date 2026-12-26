import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Marked from './Marked.astro';

afterEach(() => {
  vi.unstubAllEnvs();
});

async function render(): Promise<string> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Marked, {
    props: { mark: 'none', class: 'relative' },
    slots: { default: '+1' },
  });
  return html.trim();
}

describe('Marked', () => {
  it('prints the text alone outside the CMS preview', async () => {
    vi.stubEnv('CMS_PREVIEW', '');
    expect(await render()).toBe('+1');
  });

  it('wraps the text with its mark in the preview', async () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    expect(await render()).toMatch(
      /^<span data-cms="none" class="relative"[^>]*>\+1<\/span>$/,
    );
  });
});
