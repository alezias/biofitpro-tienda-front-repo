/** `process.env` where there is one. */
export function processEnv(): Record<string, string | undefined> {
  // Through globalThis: the template has no Node type definitions, and browsers have no process.
  return (
    (globalThis as { process?: { env: Record<string, string | undefined> } })
      .process?.env ?? {}
  );
}
