import { beforeEach, describe, expect, it, vi } from 'vitest';

const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getEntry }));

const { fill, getPage, imageSrc } = await import('./index');

beforeEach(() => getEntry.mockReset());

describe('getPage', () => {
  it('returns the data of the page file', async () => {
    getEntry.mockResolvedValue({ data: { template: 'about', title: 'T' } });
    expect(await getPage('about')).toEqual({ template: 'about', title: 'T' });
    expect(getEntry).toHaveBeenCalledWith('pages', 'about');
  });

  it('names the missing file', async () => {
    getEntry.mockResolvedValue(undefined);
    await expect(getPage('about')).rejects.toThrow(
      'Missing page copy: src/content/pages/about.yaml',
    );
  });

  it('rejects a file whose template is another page', async () => {
    getEntry.mockResolvedValue({ data: { template: 'contacts' } });
    await expect(getPage('about')).rejects.toThrow(
      'has template "contacts"; it must be "about"',
    );
  });
});

describe('imageSrc', () => {
  it('takes a path or Astro image metadata', () => {
    expect(imageSrc('/a.jpg')).toBe('/a.jpg');
    expect(imageSrc({ src: '/b.jpg' })).toBe('/b.jpg');
  });

  it('re-exports fill', () => {
    expect(fill('{a}', { a: 1 })).toBe('1');
  });
});
