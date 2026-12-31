import { describe, expect, it } from 'vitest';
import { REMOTE_SOURCES, remoteSource } from './sources';

describe('remoteSource', () => {
  it('gives each registered source for its name', () => {
    for (const source of REMOTE_SOURCES)
      expect(remoteSource(source.name)).toBe(source);
  });

  it.each(['', 'content', 'mock', '__proto__', 'constructor'])(
    'gives none for %j',
    (name) => {
      expect(remoteSource(name)).toBeUndefined();
    },
  );
});
