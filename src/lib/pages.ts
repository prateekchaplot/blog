import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from '../config';

export type Page = CollectionEntry<'pages'>;

export const ABOUT_PAGE_SLUG = 'about';

/** Returns every Page with a deterministic slug order. */
export async function getPages(): Promise<Page[]> {
  const pages = await getCollection('pages');
  return pages.sort((a, b) => a.id.localeCompare(b.id));
}

export function pagePath(slug: string): string {
  return url(`/${slug}/`);
}
