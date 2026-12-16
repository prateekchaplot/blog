# 03: Standalone Pages and the About page

**What to build:** The ability to author standalone **Pages** as Markdown files and have them reachable at the site root by their filename **Slug**, with a seeded About **Page** served at `/about/` under the base path. A Page requires `title` and optionally accepts `description`. The shared header links to the About Page from every page, and Page slugs that would collide with reserved top-level routes (such as the posts prefix, the feed, or the 404 route) are rejected or documented as a collision guard. Build-output tests cover the Page route, header link resolution, and slug collision handling.

**Blocked by:** 02 (Publish a Post from Markdown).

**Status:** ready-for-agent

- [ ] Page front matter accepts a required `title` and optional `description`, with slug derived from the filename.
- [ ] The seed About Page is emitted at its base-prefixed `/about/` route and renders its title and Markdown body using the shared layout.
- [ ] The shared header includes a working base-prefixed link to the About Page from the home page, Post pages, and Page pages.
- [ ] Page slugs that collide with reserved top-level routes are rejected at build time with a clear error and the rule is documented.
- [ ] Build-output tests assert the Page route, rendered content, header link resolution, and collision rejection with cleanup of any temporary fixture.
