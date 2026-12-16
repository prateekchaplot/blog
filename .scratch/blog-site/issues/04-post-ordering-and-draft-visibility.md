# 04: Post ordering and Draft visibility

**What to build:** Deterministic newest-first ordering for published **Posts** on the home page, and a **Draft** flag that controls whether a Post appears publicly. Posts accept an optional `draft` boolean defaulting to false. Production builds exclude Draft Posts from emitted routes and the home listing, while the local dev server exposes Draft routes so the author can preview them before publishing. Posts sort by `pubDate` descending with a deterministic slug tie-breaker; future dates are not treated specially. Build-output and dev-server tests use temporary Post fixtures to cover ordering, tie-breaking, production exclusion, and dev inclusion.

**Blocked by:** 02 (Publish a Post from Markdown).

**Status:** resolved

- [x] Home page lists published Posts newest first by publication date, with a deterministic slug tie-breaker for equal dates.
- [x] A Post with `draft: true` is absent from the production build's home listing and has no emitted route in production.
- [x] The local dev server serves a Draft Post at its route and includes it in the local preview.
- [x] A Post without the `draft` field is treated as published.
- [x] Tests at the public-output seam verify ordering, tie-breaking, production Draft exclusion, and dev Draft visibility using temporary fixtures that are cleaned up even on failure.

## Comments

- Added an optional `draft` boolean to the Post schema (default false) and split Post visibility in `src/lib/posts.ts`: `getPublishedPosts()` now filters Drafts, while `getVisiblePosts()` also includes them under the dev server. The home page and Post route use the environment-aware helper, so production emits no Draft route or listing entry while `astro dev` previews Drafts.
- Build-output tests now cover newest-first ordering with a slug tie-breaker, future dates staying published, production Draft exclusion, implicit publication without a `draft` field, and dev-server Draft visibility. Temporary fixtures are batched and cleaned up in `finally`, and the dev-server test kills the spawned process tree. Verified with `npm test` and `npm run check`.
- Review follow-up: made the slug tie-breaker code-unit based rather than locale-dependent, added a rebuild assertion for deterministic ordering and routes, hardened batch fixture creation so a partial write still cleans up, and asserted the dev preview still lists Published Posts alongside the Draft.
