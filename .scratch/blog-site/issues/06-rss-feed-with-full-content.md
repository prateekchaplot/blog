# 06: RSS feed with full content and autodiscovery

**What to build:** An RSS 2.0 feed emitted at `rss.xml` under the configured base path, containing **Published Posts** newest first with full rendered post HTML and absolute links that respect the base path. Every page declares the feed through an RSS autodiscovery `<link rel="alternate" type="application/rss+xml">` tag whose URL respects the base path. Feed content excludes Draft Posts. Build-output tests parse the emitted feed and assert well-formedness, ordering, draft exclusion, full content, absolute base-prefixed links, and autodiscovery tags on pages.

**Blocked by:** 04 (Post ordering and Draft visibility).

**Status:** resolved

- [x] A well-formed RSS 2.0 feed is emitted at the base-prefixed `rss.xml` location with channel metadata derived from the central site configuration.
- [x] Feed items contain only published Posts, ordered newest first with the same deterministic tie-breaker as the home listing.
- [x] Each item includes the full rendered Post HTML and absolute links derived from the configured site origin and base path.
- [x] Every emitted page includes an RSS autodiscovery link whose href respects the base path.
- [x] Build-output tests parse the feed XML and assert valid RSS structure, ordering, Draft exclusion, full content, absolute links, and autodiscovery links, using temporary fixtures where needed with cleanup.

## Comments

- Added a static `src/pages/rss.xml.ts` endpoint that emits RSS 2.0 at `dist/rss.xml` (served at the base-prefixed `/blog/rss.xml`). Channel metadata comes from `src/config.ts`; items come from `getPublishedPosts()` in the existing newest-first/slug-tie-break order.
- Item links and GUIDs use the single URL helper with `{ absolute: true }`, and each item carries the full `entry.rendered.html` in `<content:encoded>` (CDATA-escaped). An item with no rendered HTML fails the build instead of silently shipping empty content.
- Added an RSS autodiscovery `<link rel="alternate" type="application/rss+xml">` to the shared `BaseLayout`, so every page (home, Posts, Pages) points at the base-prefixed feed.
- Build-output tests now parse the feed with `sax` (new dev dependency) and assert well-formed structure, channel metadata, Published-only newest-first ordering, absolute base-prefixed links and GUIDs, full rendered Markdown, and autodiscovery on every emitted page. The ordering and Draft fixture tests also assert feed order, determinism across rebuilds, and Draft exclusion/inclusion.
- Review follow-up: moved feed serialization into `src/lib/feed.ts`, renamed the escaping helper, absolutized `href`/`src` values inside post HTML (root-relative URLs carry the base path; other relative URLs resolve against the Post URL), and added a fixture test for in-content links and images. Test helpers now share the absolute Post URL and node constructors, reuse `findTag`, and accept a link resolver for feed content.
- Verified with `npm run check` and the full `npm test` suite.
