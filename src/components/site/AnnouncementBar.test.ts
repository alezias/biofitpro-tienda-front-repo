import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AnnouncementBar from './AnnouncementBar.astro';

const state = vi.hoisted(() => ({
  show: true as boolean | undefined,
}));

vi.mock('../../lib/settings', async () => {
  const { fillStore } = await import('../../lib/settings/values');
  return {
    fillStore,
    getStoreValues: async () => ({
      store: 'BioFitPro',
      city: 'Quito, Ecuador',
      threshold: '$30',
      surcharge: '6',
    }),
    getSettings: async () => ({
      kind: 'announcement',
      ...(state.show === undefined ? {} : { show: state.show }),
      text: 'Envío *GRATIS* en compras desde {threshold}',
      phoneText: 'Envío *GRATIS* desde {threshold}',
    }),
  };
});

beforeEach(() => {
  state.show = true;
});

const render = async (): Promise<string> =>
  (await AstroContainer.create()).renderToString(AnnouncementBar);

describe('AnnouncementBar', () => {
  it('shows the bar with both texts when the switch is on', async () => {
    const html = await render();
    expect(html).toContain(
      'Envío <strong class="text-highlight">GRATIS</strong> desde $30',
    );
    expect(html).toContain(
      'Envío <strong class="text-highlight">GRATIS</strong> en compras desde $30',
    );
  });

  it('draws nothing when the switch is off', async () => {
    state.show = false;
    const html = await render();
    expect(html).toBe('');
  });

  it('shows the bar when the switch is missing', async () => {
    state.show = undefined;
    const html = await render();
    expect(html).toContain(
      'Envío <strong class="text-highlight">GRATIS</strong> en compras desde $30',
    );
  });
});
