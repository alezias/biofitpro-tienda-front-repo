import { describe, expect, it } from 'vitest';
import { validateProjectConfig } from './project-config.ts';

function valid(): Record<string, unknown> {
  return {
    name: 'demo',
    packageManager: 'npm',
    defaultBranch: 'main',
    check: { fast: [{ name: 'tsc', command: 'npm run typecheck' }], e2e: [] },
    worktrees: { folder: '../demo-wt', taskId: '^\\d+\\.\\d+[a-z]$' },
    mutation: { level: 'diff', groups: [{ name: 'app', prefixes: ['src/'] }] },
    comments: { skip: [], forbidden: [] },
  };
}

describe('validateProjectConfig', () => {
  it('returns a valid config as it is', () => {
    const config = valid();
    expect(validateProjectConfig(config)).toBe(config);
  });

  it('accepts mutation level off with no group', () => {
    const config = { ...valid(), mutation: { level: 'off', groups: [] } };
    expect(validateProjectConfig(config)).toBe(config);
  });

  it.each([
    [null, 'the default export must be an object'],
    [
      { ...valid(), name: 'My App' },
      'name must be lowercase letters, digits and dashes',
    ],
    [
      { ...valid(), packageManager: 'yarn' },
      'packageManager must be npm or pnpm',
    ],
    [{ ...valid(), defaultBranch: '' }, 'defaultBranch must be a branch name'],
    [
      { ...valid(), check: { fast: [] } },
      'check.fast and check.e2e must be lists',
    ],
    [
      { ...valid(), check: { fast: [{ name: 'x' }], e2e: [] } },
      'every check step needs a name and a command',
    ],
    [
      { ...valid(), worktrees: { folder: '../x' } },
      'worktrees.folder and worktrees.taskId must be strings',
    ],
    [
      { ...valid(), mutation: { level: 'some', groups: [] } },
      'mutation.level must be off, diff or full',
    ],
    [
      { ...valid(), mutation: { level: 'diff', groups: 'app' } },
      'mutation.groups must be a list',
    ],
    [
      {
        ...valid(),
        mutation: {
          level: 'diff',
          groups: [{ name: 'App', prefixes: ['src/'] }],
        },
      },
      'a mutation group name must be lowercase letters, digits and dashes',
    ],
    [
      {
        ...valid(),
        mutation: {
          level: 'diff',
          groups: [
            { name: 'app', prefixes: ['src/'] },
            { name: 'app', prefixes: ['lib/'] },
          ],
        },
      },
      'mutation group app is listed twice',
    ],
    [
      {
        ...valid(),
        mutation: { level: 'diff', groups: [{ name: 'app', prefixes: [] }] },
      },
      'mutation group app needs at least one prefix',
    ],
    [
      { ...valid(), mutation: { level: 'full', groups: [] } },
      'mutation.level is on but there is no group',
    ],
    [
      { ...valid(), comments: { skip: [] } },
      'comments.skip and comments.forbidden must be lists',
    ],
  ])('refuses %j', (config, message) => {
    expect(() => validateProjectConfig(config)).toThrow(
      `tooling/project.config.ts: ${message}`,
    );
  });

  it('refuses a pattern that is not a valid RegExp', () => {
    expect(() =>
      validateProjectConfig({
        ...valid(),
        comments: { skip: [], forbidden: ['('] },
      }),
    ).toThrow(SyntaxError);
  });
});
