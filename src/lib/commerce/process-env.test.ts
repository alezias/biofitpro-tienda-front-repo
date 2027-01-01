import { afterEach, describe, expect, it, vi } from 'vitest';
import { processEnv } from './process-env';

afterEach(() => vi.unstubAllGlobals());

describe('processEnv', () => {
  it('is the environment of the process', () => {
    vi.stubGlobal('process', { env: { A: 'b' } });
    expect(processEnv()).toEqual({ A: 'b' });
  });

  it('is empty where there is no process, as in a browser', () => {
    vi.stubGlobal('process', undefined);
    expect(processEnv()).toEqual({});
  });
});
