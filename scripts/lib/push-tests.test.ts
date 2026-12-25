import { describe, expect, it } from 'vitest';
import { filesToTest, isNoCommit, parsePushedRefs } from './push-tests.ts';

describe('parsePushedRefs', () => {
  it('reads one ref per line and skips blank lines', () => {
    expect(
      parsePushedRefs(
        'refs/heads/a 111 refs/heads/a 222\n\nrefs/heads/b 333 refs/heads/b 000\n',
      ),
    ).toEqual([
      { localSha: '111', remoteSha: '222' },
      { localSha: '333', remoteSha: '000' },
    ]);
  });
});

describe('isNoCommit', () => {
  it('is true only for the all-zero id', () => {
    expect(isNoCommit('0'.repeat(40))).toBe(true);
    expect(isNoCommit(`${'0'.repeat(39)}1`)).toBe(false);
  });
});

describe('filesToTest', () => {
  const all = () => true;

  it('keeps the files a test can import', () => {
    const own = [
      'src/a.ts',
      'src/b.tsx',
      'scripts/c.mjs',
      'src/d.json',
      'src/e.astro',
      'docs/f.md',
      'src/g.css',
    ];
    expect(filesToTest(own, undefined, all)).toEqual(own.slice(0, 5));
  });

  it('drops the files the remote branch already has', () => {
    // main.ts came in with a merge: it differs from the remote branch but is not the branch's own.
    expect(
      filesToTest(
        ['src/old.ts', 'src/new.ts'],
        ['src/new.ts', 'src/main.ts'],
        all,
      ),
    ).toEqual(['src/new.ts']);
  });

  it('drops a deleted file', () => {
    expect(
      filesToTest(
        ['src/gone.ts', 'src/here.ts'],
        undefined,
        (file) => file === 'src/here.ts',
      ),
    ).toEqual(['src/here.ts']);
  });
});
