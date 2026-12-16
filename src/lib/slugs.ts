const slugifySegment = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const filenameStem = (entry: string): string =>
  entry.replace(/\.[^./\\]+$/, '');

/**
 * Derive a lowercase kebab-case Slug from a content entry's filename,
 * ignoring any front matter value. Path separators become slug separators.
 */
export function slugFromEntry(entry: string): string {
  return filenameStem(entry).split(/[\\/]/).map(slugifySegment).join('/');
}

/**
 * Top-level names owned by the site rather than by a Page. A Page with one of
 * these names would overlap the Posts namespace, the RSS feed, the 404 route,
 * or Astro's generated asset directory.
 */
const RESERVED_PAGE_SLUGS = ['posts', 'rss.xml', '404', '_astro'] as const;

const reservedPageSlugs = new Set<string>(RESERVED_PAGE_SLUGS);

/**
 * Reject a Page filename that would publish into, or otherwise claim, a
 * reserved top-level route. The raw filename is checked as well as the derived
 * Slug because reserved names such as `rss.xml.md` and `_astro.md` normalize
 * to different Slugs.
 */
export function rejectReservedPageSlug(slug: string, entry: string): void {
  const stem = filenameStem(entry);
  const reservedName = reservedPageSlugs.has(slug)
    ? slug
    : reservedPageSlugs.has(stem.toLowerCase())
      ? stem
      : undefined;

  if (!reservedName) return;

  throw new Error(
    `Page "${entry}" (Slug "${slug}") uses the reserved top-level name "${reservedName}". ` +
      `Rename the Page file; reserved top-level names are: ${RESERVED_PAGE_SLUGS.join(', ')}.`,
  );
}
