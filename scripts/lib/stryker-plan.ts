// Maps changed source files to Stryker groups. The groups come from tooling/project.config.ts (mutation.groups); each
// runs with tooling/stryker/stryker.group.config.mjs and its own Vitest config, so a group runs only the tests that
// cover it. Pure: the caller reads git, the config and the file system, so these rules are tested without them.
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { MutationGroup } from './project-config.ts';

export function groupNames(groups: readonly MutationGroup[]): string[] {
  return groups.map((group) => group.name);
}

// First matching group wins. Prefixes are repo-relative with forward slashes. Every file the base Stryker config
// mutates must match a group; planFiles throws for any that does not.
export function groupOf(
  file: string,
  groups: readonly MutationGroup[],
): string | undefined {
  return groups.find((group) =>
    group.prefixes.some((prefix) => file.startsWith(prefix)),
  )?.name;
}

// True when the base config's `mutate` list selects the file: some pattern matches, and no `!` pattern does.
export function isMutated(file: string, patterns: readonly string[]): boolean {
  let included = false;
  for (const pattern of patterns) {
    if (pattern.startsWith('!')) {
      if (path.posix.matchesGlob(file, pattern.slice(1))) return false;
    } else if (path.posix.matchesGlob(file, pattern)) {
      included = true;
    }
  }
  return included;
}

// The source a changed file stands for: a changed foo.test.ts counts as a change to foo.ts (only when
// foo.ts exists; likewise foo.test.tsx and foo.tsx); a changed .ts or .tsx file is its own source; anything
// else has no source.
export function sourceOf(
  changed: string,
  exists: (file: string) => boolean = existsSync,
): string | undefined {
  const test = /\.test\.(tsx?)$/.exec(changed);
  if (test?.[1]) {
    const source = `${changed.slice(0, -test[0].length)}.${test[1]}`;
    return exists(source) ? source : undefined;
  }
  return /\.tsx?$/.test(changed) ? changed : undefined;
}

export interface Plan {
  // Source files per group, sorted. A group with no file is left out.
  groups: Record<string, string[]>;
  // Changed files that are not mutated: not TypeScript, outside the mutate list, or a test with no source.
  dropped: string[];
}

export function planFiles(
  changed: readonly string[],
  patterns: readonly string[],
  groups: readonly MutationGroup[],
  exists: (file: string) => boolean = existsSync,
): Plan {
  const sources = new Set<string>();
  const dropped: string[] = [];
  for (const file of changed) {
    const source = sourceOf(file, exists);
    if (source === undefined || !isMutated(source, patterns)) {
      dropped.push(file);
      continue;
    }
    sources.add(source);
  }
  const byGroup = new Map<string, string[]>();
  for (const source of [...sources].sort()) {
    const group = groupOf(source, groups);
    if (group === undefined) {
      throw new Error(
        `no Stryker group for ${source}; add a prefix to mutation.groups in tooling/project.config.ts`,
      );
    }
    byGroup.set(group, [...(byGroup.get(group) ?? []), source]);
  }
  return {
    groups: Object.fromEntries(
      groupNames(groups)
        .filter((name) => byGroup.has(name))
        .map((name) => [name, byGroup.get(name) ?? []]),
    ),
    dropped: dropped.sort(),
  };
}
