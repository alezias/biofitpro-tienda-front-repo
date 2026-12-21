/** The branch that Cloudflare publishes to the live domain; a build of any other branch is a preview. */
const PRODUCTION_BRANCH = 'main';

/**
 * True when this build is a Cloudflare preview of a branch other than the production one, such as the staging
 * branch or a pull request. Cloudflare names the branch in WORKERS_CI_BRANCH; a local or CI build has none and is
 * never a preview. A preview keeps search engines away, so a test copy never competes with the live store.
 */
export function isPreviewBuild(
  env: { WORKERS_CI_BRANCH?: string } = (
    globalThis as { process?: { env: { WORKERS_CI_BRANCH?: string } } }
  ).process?.env ?? {},
): boolean {
  const branch = env.WORKERS_CI_BRANCH?.trim();
  return branch !== undefined && branch !== '' && branch !== PRODUCTION_BRANCH;
}
