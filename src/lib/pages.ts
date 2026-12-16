import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from '../config';

export type Page = CollectionEntry<'pages'>;

export const ABOUT_PAGE_SLUG = 'about';

/** Returns every Page with a deterministic slug order. */
export async function getPages(): Promise<Page[]> {
  const pages = await getCollection('pages');
  return pages.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * The shared header links to the About Page, so its absence must fail the
 * build rather than ship a dead link from every page.
 */
export async function getAboutPage(): Promise<Page> {
  const about = (await getPages()).find((page) => page.id === ABOUT_PAGE_SLUG);

  if (!about) {
    throw new Error(
      `The shared header links to an About Page, but src/content/pages/${ABOUT_PAGE_SLUG}.md was not found.`,
    );
  }

  return about;
}

export function pagePath(slug: string): string {
  return url(`/${slug}/`);
}
