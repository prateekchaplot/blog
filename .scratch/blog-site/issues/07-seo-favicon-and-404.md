# 07: SEO metadata, favicon, and 404 page

**What to build:** Per-page metadata and discoverability across the site: sensible title and description on every page, absolute canonical URLs and Open Graph `title`, `description`, `type`, `url`, and `site_name` tags derived from the central configuration and base path, a minimal SVG favicon referenced from every page, and a static 404 page using the shared layout with a message and a base-prefixed home link. Build-output tests assert metadata on home, Post, and Page routes (including base-prefixed absolute URLs), favicon presence, the 404 page and its working home link, and that local links and asset references in emitted pages resolve to emitted files or valid fragments under the base path. No custom OG image generation.

**Blocked by:** 03 (Standalone Pages and the About page), 06 (RSS feed with full content and autodiscovery).

**Status:** ready-for-agent

- [ ] Home, Post, and Page pages each have a distinct sensible title, meta description, and absolute canonical URL built from configured origin and base path.
- [ ] Each page includes Open Graph `title`, `description`, `type`, `url`, and `site_name` tags with base-prefixed absolute URLs and correct page type (article for Posts, website otherwise).
- [ ] A minimal SVG favicon is served as a static asset and linked from every page.
- [ ] A static 404 page uses the shared layout, display a not-found message, and links back to the base-prefixed home page.
- [ ] Build-output tests assert SEO/Open Graph metadata, favicon reference, 404 output with working home link, and that local links and asset references across emitted pages resolve under the base path.
