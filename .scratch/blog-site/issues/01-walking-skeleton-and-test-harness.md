# 01: Walking skeleton: Astro site shell at base path with build-output test harness

**What to build:** A working, minimal Astro static site shell served under the configured base path (`/blog`), with centralized site configuration (canonical origin, base path, title, tagline, author name, footer GitHub link), a shared base layout with semantic landmarks and site identity header/footer, a branded home page, npm scripts for dev/build/preview/test on pinned Node LTS with a committed lockfile and appropriate ignores, and a Node built-in test runner harness that runs the production build and inspects emitted output.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] Dev server serves the home page under the configured base path; production build emits it; preview serves the built site.
- [x] Site origin, base path, and identity live in one central configuration and are exposed through a single URL helper; templates contain no hard-coded origin or base path.
- [x] Shared base layout renders a valid semantic document with site identity, header, main landmark, footer GitHub link, and base-prefixed asset references.
- [x] The test entry point runs a production build and asserts the emitted home output exists under the base path with base-prefixed links and assets.
- [x] Node LTS is pinned consistently for local and CI use, the lockfile is committed, and dependencies/build output are ignored.

## Comments

- Implemented in `b11dbdf` with review fixes on top: Astro site shell under `/blog`, centralized config and single URL helper, semantic base layout with base-prefixed stylesheet, and build-output tests. Verified with `npm test`, `npm run check`, and dev/preview requests to `/blog/`.
