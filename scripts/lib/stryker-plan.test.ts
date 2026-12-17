import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MutationGroup } from './project-config.ts';
import {
  groupNames,
  groupOf,
  isMutated,
  planFiles,
  sourceOf,
} from './stryker-plan.ts';

// The base config's `mutate` list, as tooling/stryker/stryker.config.json has it.
const MUTATE = [
  'preview-contract/src/**/*.ts',
  '!preview-contract/src/**/*.test.ts',
  'preview-protocol/src/**/*.ts',
  '!preview-protocol/src/**/*.test.ts',
  'cms-contract/src/**/*.ts',
  '!cms-contract/src/**/*.test.ts',
  'cms-server/src/**/*.ts',
  '!cms-server/src/**/*.test.ts',
  'preview-render-server/src/**/*.ts',
  '!preview-render-server/src/**/*.test.ts',
  '!preview-render-server/src/**/*.d.ts',
  '!preview-render-server/src/types.ts',
  '!preview-render-server/src/build.ts',
];

// Groups as a project's tooling/project.config.ts lists them: a file rule before its folder, a folder before its package.
const GROUPS: MutationGroup[] = [
  {
    name: 'serve',
    prefixes: [
      'preview-render-server/src/serve/',
      'preview-render-server/src/preview-config.ts',
    ],
  },
  { name: 'renderer', prefixes: ['preview-render-server/src/'] },
  { name: 'protocol', prefixes: ['preview-protocol/src/'] },
  { name: 'cms-git-ops', prefixes: ['cms-server/src/git/ops.ts'] },
  { name: 'cms-git', prefixes: ['cms-server/src/git/'] },
  { name: 'cms-server', prefixes: ['cms-server/src/'] },
];

describe('groupOf', () => {
  it.each([
    ['preview-render-server/src/serve/static.ts', 'serve'],
    ['preview-render-server/src/preview-config.ts', 'serve'],
    ['preview-render-server/src/render/envelope.ts', 'renderer'],
    ['preview-protocol/src/index.ts', 'protocol'],
    ['cms-server/src/git/repo.ts', 'cms-git'],
    ['cms-server/src/git/ops.ts', 'cms-git-ops'],
    ['cms-server/src/run.ts', 'cms-server'],
    ['cms-server/src/brand-new/x.ts', 'cms-server'],
  ])('puts %s in group %s', (file, group) => {
    expect(groupOf(file, GROUPS)).toBe(group);
  });

  it('has no group for a file outside every source folder', () => {
    expect(groupOf('sample-site/src/pages/index.ts', GROUPS)).toBeUndefined();
    expect(groupOf('cms-server/test/helpers/x.ts', GROUPS)).toBeUndefined();
  });

  it('does not take a sibling folder whose name starts the same way', () => {
    // `serve` must match its folder, not `serve-extra/`.
    expect(groupOf('preview-render-server/src/serve-extra/x.ts', GROUPS)).toBe(
      'renderer',
    );
  });

  it('lists the group names in config order', () => {
    expect(groupNames(GROUPS)).toEqual([
      'serve',
      'renderer',
      'protocol',
      'cms-git-ops',
      'cms-git',
      'cms-server',
    ]);
  });
});

describe('the generic group config', () => {
  it('exists, since every group runs through it', () => {
    expect(
      existsSync(
        new URL(
          '../../tooling/stryker/stryker.group.config.mjs',
          import.meta.url,
        ),
      ),
    ).toBe(true);
  });
});

describe('isMutated', () => {
  it('selects a source file and drops its test, declaration file and excluded entrypoint', () => {
    expect(isMutated('cms-server/src/git/repo.ts', MUTATE)).toBe(true);
    expect(isMutated('cms-server/src/git/repo.test.ts', MUTATE)).toBe(false);
    expect(isMutated('preview-render-server/src/virtual.d.ts', MUTATE)).toBe(
      false,
    );
    expect(isMutated('preview-render-server/src/build.ts', MUTATE)).toBe(false);
  });

  it('drops a file outside every pattern, including a near miss of one', () => {
    expect(isMutated('cms-server/test/helpers/x.ts', MUTATE)).toBe(false);
    expect(isMutated('cms-server/src/git/repo.js', MUTATE)).toBe(false);
    expect(isMutated('preview-render-server/src/build.tsx', MUTATE)).toBe(
      false,
    );
  });
});

describe('sourceOf', () => {
  const exists = (file: string): boolean =>
    file === 'cms-server/src/git/repo.ts';

  it('takes a changed test file to its source when the source exists', () => {
    expect(sourceOf('cms-server/src/git/repo.test.ts', exists)).toBe(
      'cms-server/src/git/repo.ts',
    );
  });

  it('has no source for a test file whose source is gone', () => {
    expect(sourceOf('cms-server/src/git/gone.test.ts', exists)).toBeUndefined();
  });

  it('maps a changed test.tsx to its tsx source, and a tsx file is its own source', () => {
    const existsTsx = (file: string): boolean =>
      file === 'cms-editor/src/ui/app.tsx';
    expect(sourceOf('cms-editor/src/ui/app.test.tsx', existsTsx)).toBe(
      'cms-editor/src/ui/app.tsx',
    );
    expect(sourceOf('cms-editor/src/ui/app.tsx', existsTsx)).toBe(
      'cms-editor/src/ui/app.tsx',
    );
    expect(
      sourceOf('cms-editor/src/ui/gone.test.tsx', existsTsx),
    ).toBeUndefined();
    expect(
      sourceOf('cms-editor/src/ui/app.test.tsx', () => false),
    ).toBeUndefined();
  });

  it('is its own source for a TypeScript file, and none for another file', () => {
    expect(sourceOf('cms-server/src/git/repo.ts', exists)).toBe(
      'cms-server/src/git/repo.ts',
    );
    expect(sourceOf('cms-server/src/git/repo.json', exists)).toBeUndefined();
    expect(sourceOf('DOCS/x.md', exists)).toBeUndefined();
  });
});

describe('planFiles', () => {
  const exists = (file: string): boolean =>
    file.startsWith('cms-server/src/') || file.startsWith('preview-');

  it('groups the changed sources, sorted, and lists what it drops', () => {
    const plan = planFiles(
      [
        'preview-render-server/src/serve/static.ts',
        'cms-server/src/git/repo.ts',
        'cms-server/src/git/repo.test.ts',
        'cms-server/src/git/repo.test.ts',
        'docs/notes.md',
        'preview-render-server/src/types.ts',
        'preview-render-server/src/build.ts',
      ],
      MUTATE,
      GROUPS,
      exists,
    );
    expect(plan).toEqual({
      groups: {
        serve: ['preview-render-server/src/serve/static.ts'],
        'cms-git': ['cms-server/src/git/repo.ts'],
      },
      dropped: [
        'docs/notes.md',
        'preview-render-server/src/build.ts',
        'preview-render-server/src/types.ts',
      ],
    });
  });

  it('gives an empty plan for no changed file', () => {
    expect(planFiles([], MUTATE, GROUPS, exists)).toEqual({
      groups: {},
      dropped: [],
    });
  });

  it('throws when a mutated file has no group, so a new package cannot be skipped silently', () => {
    expect(() =>
      planFiles(
        ['sample-site/src/x.ts'],
        ['sample-site/src/**/*.ts'],
        GROUPS,
        () => true,
      ),
    ).toThrow('no Stryker group for sample-site/src/x.ts');
  });
});
