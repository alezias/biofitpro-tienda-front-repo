/**
 * The build switch of the whole layer. Only the layout reads it, at build time; the browser never
 * does, so the switch itself is not in the browser bundle.
 */

/** The value of ANALYTICS that turns the layer on. Any other value, or none, leaves it off. */
export const ANALYTICS_ON = 'on';

type Env = Record<string, string | undefined>;

/**
 * True when the build has ANALYTICS=on. Read like the other build switches: from `process.env`
 * (a CI or Cloudflare variable) or from `import.meta.env` (a .env file).
 */
export function analyticsSwitch(
  processEnv: Env | undefined = (globalThis as { process?: { env: Env } })
    .process?.env,
  viteEnv: Env | undefined = import.meta.env,
): boolean {
  return (processEnv?.ANALYTICS || viteEnv?.ANALYTICS) === ANALYTICS_ON;
}
