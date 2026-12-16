# 06: RSS feed with full content and autodiscovery

**What to build:** An RSS 2.0 feed emitted at `rss.xml` under the configured base path, containing **Published Posts** newest first with full rendered post HTML and absolute links that respect the base path. Every page declares the feed through an RSS autodiscovery `<link rel="alternate" type="application/rss+xml">` tag whose URL respects the base path. Feed content excludes Draft Posts. Build-output tests parse the emitted feed and assert well-formedness, ordering, draft exclusion, full content, absolute base-prefixed links, and autodiscovery tags on pages.

**Blocked by:** 04 (Post ordering and Draft visibility).

**Status:** ready-for-agent

- [ ] A well-formed RSS 2.0 feed is emitted at the base-prefixed `rss.xml` location with channel metadata derived from the central site configuration.
- [ ] Feed items contain only published Posts, ordered newest first with the same deterministic tie-breaker as the home listing.
- [ ] Each item includes the full rendered Post HTML and absolute links derived from the configured site origin and base path.
- [ ] Every emitted page includes an RSS autodiscovery link whose href respects the base path.
- [ ] Build-output tests parse the feed XML and assert valid RSS structure, ordering, Draft exclusion, full content, absolute links, and autodiscovery links, using temporary fixtures where needed with cleanup.
