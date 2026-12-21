import { describe, expect, it } from 'vitest';
import { compareSnapshots, describeChange } from './snapshot-diff.ts';

const base = {
  branch: 'main',
  head: 'aaa',
  refs: 'refs/heads/main aaa',
  localConfig: 'core.bare=false',
  nodeModules: 'astro',
};

describe('compareSnapshots', () => {
  it('finds nothing when nothing changed', () => {
    expect(compareSnapshots(base, { ...base })).toEqual({
      fatal: [],
      notes: [],
    });
  });

  it('treats a moved ref as a note, not a failure', () => {
    const after = {
      ...base,
      refs: 'refs/heads/main aaa\nrefs/heads/task/1 bbb',
    };
    expect(compareSnapshots(base, after)).toEqual({
      fatal: [],
      notes: ['refs: added refs/heads/task/1 bbb'],
    });
  });

  it('treats a changed head, branch, config or node_modules as fatal and names the change', () => {
    const after = {
      ...base,
      head: 'bbb',
      branch: 'dev',
      localConfig: 'core.bare=false\ncore.hooksPath=x',
      nodeModules: '',
    };
    expect(compareSnapshots(base, after).fatal).toEqual([
      'branch: main -> dev',
      'head: aaa -> bbb',
      'localConfig: added core.hooksPath=x',
      'nodeModules: astro -> (empty)',
    ]);
  });
});

describe('describeChange', () => {
  it('shows added and removed lines, and counts the rest', () => {
    const before = 'a\nb';
    const after = 'b\nc\nd\ne\nf';
    expect(describeChange('refs', before, after)).toBe(
      'refs: added c; d; e; and 1 more, removed a',
    );
  });
});
