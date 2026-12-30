import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getInfoPage, listInfoPages } from './index';
import { infoSchema } from './schema';

const { getCollection, getEntry } = vi.hoisted(() => ({
  getCollection: vi.fn(),
  getEntry: vi.fn(),
}));
vi.mock('astro:content', () => ({ getCollection, getEntry }));
vi.mock('../settings', () => ({
  checkStoreValueTexts: vi.fn(),
  getStoreValues: async () => ({ store: 'Tienda Uno', city: 'Quito' }),
  fillStore: (text: string) => text.replaceAll('{store}', 'Tienda Uno'),
}));

const entry = (id: string, data: object) => ({
  id,
  data: infoSchema().parse({ title: 'T {store}', summary: 'S', ...data }),
  rendered: { html: `<p>${id} {store}</p>` },
});

beforeEach(() => {
  getCollection.mockReset();
  getEntry.mockReset();
});

describe('the information pages', () => {
  it('lists every page in order, filling the texts above the body and leaving the body as written', async () => {
    getCollection.mockResolvedValue([
      entry('b', { order: 2, draft: true }),
      entry('a', { order: 1, meta: { description: 'En {store}' } }),
    ]);
    const pages = await listInfoPages();
    expect(pages.map(({ entry: _, ...page }) => page)).toEqual([
      {
        id: 'a',
        title: 'T Tienda Uno',
        summary: 'S',
        seoTitle: '',
        seoDescription: 'En Tienda Uno',
        draft: false,
        order: 1,
        html: '<p>a {store}</p>',
      },
      {
        id: 'b',
        title: 'T Tienda Uno',
        summary: 'S',
        seoTitle: '',
        seoDescription: '',
        draft: true,
        order: 2,
        html: '<p>b {store}</p>',
      },
    ]);
  });

  it('reads one page by its file name, and nothing for a name with no file', async () => {
    getEntry.mockResolvedValueOnce(entry('a', {}));
    expect((await getInfoPage('a'))?.id).toBe('a');
    expect(await getInfoPage('z')).toBeUndefined();
  });

  it.each(['title', 'summary'])('refuses an empty %s', (key) => {
    const data = { title: 'T', summary: 'S', [key]: '' };
    expect(infoSchema().safeParse(data).success).toBe(false);
  });
});
