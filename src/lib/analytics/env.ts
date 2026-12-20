/**
 * The build switch of the whole layer. Only the layout reads it, at build time; the browser never
 * does, so the switch itself is not in the browser bundle.
 */

/** The value of ANALYTICS that turns the layer on. Any other value, or none, leaves it off. */
export const ANALYTICS_ON = 'on';

type Env = Record<string, string | undefined>;

/** The only branch whose build may measure. */
const PRODUCTION_BRANCH = 'main';

/**
 * True when the build has ANALYTICS=on. Read like the other build switches: from `process.env`
 * (a CI or Cloudflare variable) or from `import.meta.env` (a .env file).
 *
 * A build of any other branch is off even with ANALYTICS=on: Cloudflare sets WORKERS_CI_BRANCH on
 * its builds, and may apply the production variables to preview builds. A local build has no
 * branch variable and follows ANALYTICS alone.
 */
export function analyticsSwitch(
  processEnv: Env | undefined = (globalThis as { process?: { env: Env } })
    .process?.env,
  viteEnv: Env | undefined = import.meta.env,
): boolean {
  const branch = processEnv?.WORKERS_CI_BRANCH;
  if (branch && branch !== PRODUCTION_BRANCH) return false;
  return (processEnv?.ANALYTICS || viteEnv?.ANALYTICS) === ANALYTICS_ON;
}
