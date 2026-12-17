import { describe, expect, it } from 'vitest';
import { parseOptions } from './stryker-changed.ts';

const NAMES = ['app', 'protocol'];

describe('parseOptions', () => {
  it('plans the changed files against origin/main by default', () => {
    expect(parseOptions([], NAMES)).toEqual({
      base: 'origin/main',
      run: false,
      all: false,
      group: undefined,
      groupsJson: false,
      level: false,
    });
  });

  it('drops a bare -- that a package manager passes through', () => {
    expect(parseOptions(['--', '--run'], NAMES).run).toBe(true);
  });

  it('reads --run, --base, and --all with --group', () => {
    expect(parseOptions(['--run', '--base', 'origin/wave-6'], NAMES)).toEqual({
      base: 'origin/wave-6',
      run: true,
      all: false,
      group: undefined,
      groupsJson: false,
      level: false,
    });
    expect(
      parseOptions(['--all', '--group', 'protocol', '--run'], NAMES),
    ).toEqual({
      base: 'origin/main',
      run: true,
      all: true,
      group: 'protocol',
      groupsJson: false,
      level: false,
    });
  });

  it.each([
    [['--base'], '--base needs a value'],
    [['--frobnicate'], 'unknown option: --frobnicate'],
    [
      ['--group', 'protocol', '--run'],
      '--group needs --all (a shard covers every file of its group)',
    ],
    [['--all', '--group', 'content'], '--group must be one of app, protocol'],
  ])('rejects %j', (args, message) => {
    expect(() => parseOptions(args, NAMES)).toThrow(message);
  });
});
