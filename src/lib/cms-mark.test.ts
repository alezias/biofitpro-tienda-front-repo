import { afterEach, describe, expect, it, vi } from 'vitest';
import { cmsMark, cmsMarksOn } from './cms-mark';

// A made-up remote source, so this test holds whatever is registered.
vi.mock('./commerce/sources', () => ({
  REMOTE_SOURCES: [],
  remoteSource: (name: string) => (name === 'remote' ? { name } : undefined),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('cmsMark', () => {
  it('writes nothing outside the CMS preview', () => {
    vi.stubEnv('CMS_PREVIEW', '');
    expect(cmsMark('settings/store#phone')).toEqual({});
    expect(cmsMarksOn()).toBe(false);
  });

  it('names the field in the CMS preview', () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    expect(cmsMark('settings/store#phone')).toEqual({
      'data-cms': 'settings/store#phone',
    });
    expect(cmsMarksOn()).toBe(true);
  });

  it('writes nothing when the catalog is kept elsewhere', () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    vi.stubEnv('COMMERCE_PROVIDER', 'remote');
    expect(cmsMark('settings/store#phone')).toEqual({});
  });
});
