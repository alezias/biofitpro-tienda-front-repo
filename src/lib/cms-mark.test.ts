import { afterEach, describe, expect, it, vi } from 'vitest';
import { cmsMark, cmsMarksOn } from './cms-mark';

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

  it('writes nothing when the catalog comes from Shopify', () => {
    vi.stubEnv('CMS_PREVIEW', 'true');
    vi.stubEnv('COMMERCE_PROVIDER', 'shopify');
    expect(cmsMark('settings/store#phone')).toEqual({});
  });
});
