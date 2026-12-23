/** The branch that Cloudflare publishes to the live domain; a build of any other branch is a preview. */
const PRODUCTION_BRANCH = 'main';

type BuildEnv = { WORKERS_CI_BRANCH?: string };

/** The branch Cloudflare is building, or an empty text for a local or CI build. */
const buildBranch = (
  env: BuildEnv = (globalThis as { process?: { env: BuildEnv } }).process
    ?.env ?? {},
): string => env.WORKERS_CI_BRANCH?.trim() ?? '';

/**
 * True when this build is a Cloudflare preview of a branch other than the production one, such as the staging
 * branch or a pull request. Cloudflare names the branch in WORKERS_CI_BRANCH; a local or CI build has none and is
 * never a preview. A preview keeps search engines away, so a test copy never competes with the live store.
 */
export function isPreviewBuild(env?: BuildEnv): boolean {
  const branch = buildBranch(env);
  return branch !== '' && branch !== PRODUCTION_BRANCH;
}

/** True when Cloudflare is building the branch it publishes to the live domain. */
export function isProductionBuild(env?: BuildEnv): boolean {
  return buildBranch(env) === PRODUCTION_BRANCH;
}
