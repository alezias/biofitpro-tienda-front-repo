// Which files of a push get their unit tests run. Pure: scripts/pre-push.ts reads git and starts Vitest.

/** One line git gives the pre-push hook. */
export interface PushedRef {
  readonly localSha: string;
  readonly remoteSha: string;
}

/** Git's lines on stdin: <local ref> <local sha> <remote ref> <remote sha>. */
export function parsePushedRefs(input: string): PushedRef[] {
  return input.split('\n').flatMap((line) => {
    const [, localSha, , remoteSha] = line.trim().split(/\s+/);
    return localSha === undefined || remoteSha === undefined
      ? []
      : [{ localSha, remoteSha }];
  });
}

/** The all-zero id git uses for "no commit": a deleted branch, or one the remote does not have. */
export const isNoCommit = (sha: string): boolean => /^0+$/.test(sha);

/**
 * The changed files a test can import. A deleted file is left out: no test can be found from it.
 * `pushed` is what differs from the remote branch, or undefined when the remote does not have the branch.
 */
export function filesToTest(
  own: readonly string[],
  pushed: readonly string[] | undefined,
  exists: (file: string) => boolean,
): string[] {
  const fresh = pushed === undefined ? undefined : new Set(pushed);
  return own.filter(
    (file) =>
      /\.(?:[cm]?[jt]sx?|json|astro)$/.test(file) &&
      (fresh === undefined || fresh.has(file)) &&
      exists(file),
  );
}
