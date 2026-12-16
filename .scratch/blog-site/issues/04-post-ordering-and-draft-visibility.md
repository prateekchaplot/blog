# 04: Post ordering and Draft visibility

**What to build:** Deterministic newest-first ordering for published **Posts** on the home page, and a **Draft** flag that controls whether a Post appears publicly. Posts accept an optional `draft` boolean defaulting to false. Production builds exclude Draft Posts from emitted routes and the home listing, while the local dev server exposes Draft routes so the author can preview them before publishing. Posts sort by `pubDate` descending with a deterministic slug tie-breaker; future dates are not treated specially. Build-output and dev-server tests use temporary Post fixtures to cover ordering, tie-breaking, production exclusion, and dev inclusion.

**Blocked by:** 02 (Publish a Post from Markdown).

**Status:** ready-for-agent

- [ ] Home page lists published Posts newest first by publication date, with a deterministic slug tie-breaker for equal dates.
- [ ] A Post with `draft: true` is absent from the production build's home listing and has no emitted route in production.
- [ ] The local dev server serves a Draft Post at its route and includes it in the local preview.
- [ ] A Post without the `draft` field is treated as published.
- [ ] Tests at the public-output seam verify ordering, tie-breaking, production Draft exclusion, and dev Draft visibility using temporary fixtures that are cleaned up even on failure.
