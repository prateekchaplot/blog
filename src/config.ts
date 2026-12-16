export interface SiteConfig {
  origin: string;
  basePath: string;
  title: string;
  tagline: string;
  author: string;
  githubUrl: string;
}

export const site: SiteConfig = {
  origin: 'https://prateekchaplot.github.io',
  basePath: '/blog',
  title: 'Prateek Chaplot',
  tagline: 'Writing on software and other things.',
  author: 'Prateek Chaplot',
  githubUrl: 'https://github.com/prateekchaplot',
};

export interface UrlOptions {
  /** Return an absolute URL rooted at the configured origin. */
  absolute?: boolean;
}

/**
 * The single URL helper: joins a site-relative path onto the configured base
 * path. Pass `''` or `'/'` for the site root, routes ending in `/`, and file
 * names for assets. Paths that already include the base path are left intact.
 */
export function url(path = '', options: UrlOptions = {}): string {
  const base =
    site.basePath === '/' ? '' : site.basePath.replace(/\/+$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const withoutBase =
    base && (normalized === base || normalized.startsWith(`${base}/`))
      ? normalized.slice(base.length)
      : normalized;
  const pathname =
    withoutBase === '' || withoutBase === '/'
      ? `${base}/`
      : `${base}${withoutBase}`;

  return options.absolute
    ? new URL(pathname, site.origin).href
    : pathname;
}
