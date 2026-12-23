import { describe, expect, it } from 'vitest';
import { isPreviewBuild, isProductionBuild } from './preview';

describe('isPreviewBuild', () => {
  it('is false for a local or CI build, which has no Cloudflare branch', () => {
    expect(isPreviewBuild({})).toBe(false);
    expect(isPreviewBuild({ WORKERS_CI_BRANCH: '' })).toBe(false);
    expect(isPreviewBuild({ WORKERS_CI_BRANCH: '  ' })).toBe(false);
  });

  it('is false for the production branch', () => {
    expect(isPreviewBuild({ WORKERS_CI_BRANCH: 'main' })).toBe(false);
  });

  it('is true for the staging branch and for task branches', () => {
    expect(isPreviewBuild({ WORKERS_CI_BRANCH: 'staging' })).toBe(true);
    expect(isPreviewBuild({ WORKERS_CI_BRANCH: 'task/1.2a-x' })).toBe(true);
  });
});

describe('isProductionBuild', () => {
  it('is true only for the branch that is published', () => {
    expect(isProductionBuild({ WORKERS_CI_BRANCH: 'main' })).toBe(true);
    expect(isProductionBuild({ WORKERS_CI_BRANCH: 'staging' })).toBe(false);
    expect(isProductionBuild({ WORKERS_CI_BRANCH: '' })).toBe(false);
    expect(isProductionBuild({})).toBe(false);
  });
});
