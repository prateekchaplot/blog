# 02: Publish a Post from Markdown

**What to build:** The ability to author a **Post** as a Markdown file with schema-validated front matter and have it appear on the home page and at its own detail route. A Post requires `title`, `description`, and `pubDate`; its **Slug** comes from the filename and its route is `posts/<slug>/` under the base path. One seed placeholder Post demonstrates standard Markdown (headings, lists, links, emphasis, blockquote, inline code, fenced code block). The home page lists published Posts with title, date, description, and a base-prefixed link. Invalid or missing required front matter fails the production build with a clear validation error. Build-output tests cover the listing, detail rendering, and validation failure using a temporary fixture that is cleaned up.

**Blocked by:** 01 (Walking skeleton: Astro site shell at base path with build-output test harness).

**Status:** resolved

- [x] Post front matter requires `title`, `description`, and `pubDate`; front matter validation rejects missing or malformed required fields at build time.
- [x] A Post's slug is derived from its filename, and the Post is emitted at its base-prefixed `posts/<slug>/` route with title, publication date, and rendered Markdown body.
- [x] The seed Post demonstrates headings, lists, links, emphasis, blockquote, inline code, and a fenced code block rendered as HTML.
- [x] The home page lists the Post with title, formatted date, description, and a working base-prefixed link to its detail page.
- [x] Build-output tests assert the Post route, rendered Markdown constructs, home listing, and that invalid front matter stops the build; temporary fixtures are cleaned up even on failure.

## Comments

- Implemented the `posts` content collection with filename-derived slugs and schema validation for `title`, `description`, and `pubDate`; added the seed Post, the detail route at `posts/<slug>/`, the home listing, and build-output tests (including temporary fixtures for slug override and invalid front matter, cleaned up in `finally`). Verified with `npm test` and `npm run check`.
