/**
 * The information pages: the `info` collection (src/content/info/, see ./schema.ts), with the store's values
 * filled into the title, the summary and the search-engine texts. The text of a page is left as written.
 */
import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import { checkStoreValueTexts, fillStore, getStoreValues } from '../settings';
import { byPageOrder } from './list';

export interface InfoPage {
  readonly id: string;
  /** May hold *emphasized* words. */
  readonly title: string;
  readonly summary: string;
  /** The search-engine texts the file sets; an empty text when it sets none. */
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly draft: boolean;
  readonly order?: number;
  /** The rendered text of the page, for the link checks. */
  readonly html: string;
  /** The collection entry, for render(). */
  readonly entry: CollectionEntry<'info'>;
}

async function pageOf(entry: CollectionEntry<'info'>): Promise<InfoPage> {
  await checkStoreValueTexts(`src/content/info/${entry.id}.md`, entry.data);
  const values = await getStoreValues();
  const { title, summary, meta, draft, order } = entry.data;
  return {
    id: entry.id,
    title: fillStore(title, values),
    summary: fillStore(summary, values),
    seoTitle: fillStore(meta.title ?? '', values),
    seoDescription: fillStore(meta.description ?? '', values),
    draft,
    order,
    html: entry.rendered?.html ?? '',
    entry,
  };
}

/** Every information page, the hidden ones too, in their order. */
export async function listInfoPages(): Promise<InfoPage[]> {
  const pages = await Promise.all((await getCollection('info')).map(pageOf));
  return pages.sort(byPageOrder);
}

/** The information page of the file `id`, hidden or not, or undefined when there is none. */
export async function getInfoPage(id: string): Promise<InfoPage | undefined> {
  const entry = await getEntry('info', id);
  return entry ? pageOf(entry) : undefined;
}
