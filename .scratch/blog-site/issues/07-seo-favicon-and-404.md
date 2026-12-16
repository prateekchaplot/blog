# 07: SEO metadata, favicon, and 404 page

**What to build:** Per-page metadata and discoverability across the site: sensible title and description on every page, absolute canonical URLs and Open Graph `title`, `description`, `type`, `url`, and `site_name` tags derived from the central configuration and base path, a minimal SVG favicon referenced from every page, and a static 404 page using the shared layout with a message and a base-prefixed home link. Build-output tests assert metadata on home, Post, and Page routes (including base-prefixed absolute URLs), favicon presence, the 404 page and its working home link, and that local links and asset references in emitted pages resolve to emitted files or valid fragments under the base path. No custom OG image generation.

**Blocked by:** 03 (Standalone Pages and the About page), 06 (RSS feed with full content and autodiscovery).

**Status:** resolved

- [x] Home, Post, and Page pages each have a distinct sensible title, meta description, and absolute canonical URL built from configured origin and base path.
- [x] Each page includes Open Graph `title`, `description`, `type`, `url`, and `site_name` tags with base-prefixed absolute URLs and correct page type (article for Posts, website otherwise).
- [x] A minimal SVG favicon is served as a static asset and linked from every page.
- [x] A static 404 page uses the shared layout, display a not-found message, and links back to the base-prefixed home page.
- [x] Build-output tests assert SEO/Open Graph metadata, favicon reference, 404 output with working home link, and that local links and asset references across emitted pages resolve under the base path.

## Comments

- Extended the shared `BaseLayout` with Open Graph `title`, `description`, `type`, `url`, and `site_name` tags. All values flow through the central `url()` helper, so canonical and Open Graph URLs are absolute and base-prefixed. Posts pass `type="article"`; home and Pages default to `website`.
- Added `public/favicon.svg` (minimal dark rounded tile with an off-white monogram and warm accent) and a `<link rel="icon" type="image/svg+xml">` in the shared layout, so every emitted page references the base-prefixed static asset.
- Added a static `src/pages/404.astro` using the shared layout with a not-found heading/message, a base-prefixed home link, `noindex`, and no canonical/`og:url` because a static 404 has no canonical address. This deliberately narrows the ticket intro's flat "every page" wording for canonical/`og:url`: the checklist scopes canonical URLs to Home, Post, and Page routes, and the 404 test now pins both the `noindex` and the canonical/`og:url` omission.
- Build-output tests now cover distinct titles/descriptions/canonical URLs and Open Graph metadata on home, Post, and Page routes (derived from content files), favicon emission and references on every page, 404 layout/message/home-link/`noindex`/canonical omission, and local link/asset resolution across every emitted page (including the new 404). Fragments such as `#main` are now verified against an actual element id instead of being accepted blindly.
- Verified with `npm run check` and the full `npm test` suite (27 tests).
