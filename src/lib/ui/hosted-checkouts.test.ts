import { describe, expect, it } from 'vitest';
import { HOSTED_CHECKOUTS } from './hosted-checkouts';

describe('HOSTED_CHECKOUTS', () => {
  it('loads a function for each registered name', async () => {
    for (const load of HOSTED_CHECKOUTS.values())
      await expect(load()).resolves.toBeTypeOf('function');
  });

  it.each(['whatsapp', 'none', '__proto__'])('has none named %j', (name) => {
    expect(HOSTED_CHECKOUTS.has(name)).toBe(false);
  });
});
