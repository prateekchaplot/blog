const slugifySegment = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Derive a lowercase kebab-case Slug from a content entry's filename,
 * ignoring any front matter value. Path separators become slug separators.
 */
export function slugFromEntry(entry: string): string {
  return entry
    .replace(/\.[^./\\]+$/, '')
    .split(/[\\/]/)
    .map(slugifySegment)
    .join('/');
}

/**
 * Top-level names owned by the site rather than by a Page. A Page with one of
 * these Slugs would overlap the Posts namespace, the RSS feed, the 404 route,
 * the home route, or Astro's generated asset directory.
 */
export const RESERVED_PAGE_SLUGS = [
  'posts',
  'rss.xml',
  '404',
  'index',
  '_astro',
] as const;

const reservedPageSlugs = new Set<string>(RESERVED_PAGE_SLUGS);

/** Reject a Page Slug that would collide with a reserved top-level route. */
export function assertPageSlugAvailable(slug: string, entry: string): void {
  if (!reservedPageSlugs.has(slug)) return;

  throw new Error(
    `Page "${entry}" has the Slug "${slug}", which is reserved for a top-level site route. ` +
      `Rename the Page file so its Slug is not one of: ${RESERVED_PAGE_SLUGS.join(', ')}.`,
  );
}
