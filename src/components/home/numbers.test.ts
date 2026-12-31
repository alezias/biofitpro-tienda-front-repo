import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import Goals from './Goals.astro';
import HowToOrder from './HowToOrder.astro';

vi.mock('../../lib/settings', async (original) => ({
  ...(await original<typeof import('../../lib/settings')>()),
  getStoreValues: async () => ({ store: 'Marca' }),
}));

const head = { eyebrow: 'Antetítulo', title: 'Título' };

const goals = (number?: string) => ({
  type: 'goals' as const,
  ...head,
  lead: 'Texto.',
  items: [
    {
      number,
      title: 'Meta',
      text: 'Texto.',
      link: { label: 'Ver', href: '/tienda/' },
    },
  ],
});

const steps = (number?: string) => ({
  type: 'howToOrder' as const,
  ...head,
  steps: [{ number, title: 'Paso', text: 'Texto.' }],
  button: { label: 'Empezar' },
});

const render = async (
  component: Parameters<AstroContainer['renderToString']>[0],
  copy: unknown,
): Promise<string> =>
  (await AstroContainer.create()).renderToString(component, {
    props: { copy },
  });

/** The number of a goal is a pill on its photo; the number of a step is large text over its title. */
const PILL = 'absolute left-3 top-3 rounded-pill';
const NUMERAL = 'text-numeral';

describe.each([
  ['a goal', Goals, goals, PILL],
  ['a step', HowToOrder, steps, NUMERAL],
] as const)('the number of %s', (_, component, copy, mark) => {
  it('shows as typed', async () => {
    const html = await render(component, copy('07'));
    expect(html).toContain(mark);
    expect(html).toMatch(/>\s*07\s*<\/span>/);
  });

  it.each([undefined, ''])(
    'leaves nothing in its place for %j',
    async (none) => {
      expect(await render(component, copy(none))).not.toContain(mark);
    },
  );
});
