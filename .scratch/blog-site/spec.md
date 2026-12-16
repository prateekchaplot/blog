# Spec: Personal blog site on GitHub Pages

**Status:** ready-for-agent

## Problem Statement

The repository has no blog yet. The author wants a minimal, modern personal blog hosted for free on GitHub Pages, where writing lives as Markdown in the repository and publishing happens by pushing to `main`. The current alternatives are unattractive: a hosted CMS adds accounts, databases, and maintenance; a heavyweight framework adds dependencies, client-side JavaScript, and build complexity. Readers should get a fast, quiet, readable site that works well on any device, follows their system light/dark preference, and offers an RSS feed. The author should be able to publish a post by adding one Markdown file, with no layout or configuration work per post.

## Solution

A static blog generated with Astro from two kinds of Markdown content — **Posts** and **Pages** — and deployed to GitHub Pages by a GitHub Actions workflow. The site is served from the project-pages path (`https://prateekchaplot.github.io/blog/`) with all URLs derived from centralized site/base configuration so a custom domain stays a small change. It ships with an editorial, typography-first design in hand-written CSS: neutral palette, one warm accent, system fonts, light and dark themes driven purely by `prefers-color-scheme`, and no client-side JavaScript runtime. The site includes a home feed of Posts, Post and Page detail routes, an About Page, an RSS feed with full post content, a 404 page, SEO/Open Graph metadata, and starter content. A README documents local commands, authoring, deployment, and the one manual GitHub Pages setting; automated tests verify the built site's public output.

## User Stories

1. As the author, I want to write a Post as a Markdown file with front matter, so that publishing requires only committing a file.
2. As the author, I want a Post's front matter to require a title, description, and publication date, so that listings and feed entries never render incomplete.
3. As the author, I want to mark a Post with a draft flag, so that unfinished work can live in the repository without appearing on the public site.
4. As the author, I want drafts to be omitted from the production build, home feed, and RSS feed, so that readers never see unfinished work.
5. As the author, I want drafts to be viewable through the local dev server, so that I can preview them before publishing.
6. As the author, I want a Post's URL derived from its filename slug, so that URLs remain predictable without extra configuration.
7. As the author, I want each Post served at `/posts/<slug>/` under the configured base path, so that Posts are clearly separated from Pages.
8. As the author, I want to add a standalone Page as Markdown, so that pages like About need no layout code.
9. As the author, I want a Page's URL derived from its filename slug at the site root, so that About is reachable at `/about/`.
10. As the author, I want Pages to require only a title (with optional description), so that simple pages stay lightweight.
11. As the author, I want invalid or missing required front matter to fail the build with a clear validation error, so that malformed content cannot deploy silently.
12. As the author, I want standard Markdown — headings, lists, links, emphasis, inline code, blockquotes, and fenced code blocks — to render correctly, so that posts feel like normal writing.
13. As the author, I want fenced code blocks syntax-highlighted at build time in both light and dark themes, so that code is readable without shipping a highlighter to readers.
14. As the author, I want to add new Posts and Pages without touching templates, routes, or configuration, so that writing stays the only workflow.
15. As the author, I want a local dev server, production build, and local preview of the built site via documented npm commands, so that I can check changes before pushing.
16. As the author, I want pushing to `main` to build and deploy the site automatically, so that publishing needs no manual steps after setup.
17. As the author, I want to be able to trigger the deploy workflow manually, so that I can redeploy without an empty commit.
18. As the author, I want a failed build to stop deployment, so that a broken site never replaces the working one.
19. As the author, I want to change the canonical site origin and base path in one place, so that moving to a custom domain or a user site later is straightforward.
20. As the author, I want the site to work correctly under the `/blog` project path, with every internal link, asset, feed URL, and canonical URL carrying the base prefix, so that there are no broken paths on GitHub Pages.
21. As the author, I want the repository's README to explain prerequisites, commands, authoring, deployment, and enabling the GitHub Actions Pages source, so that setup and future changes are self-service.
22. As the author, I want the site identity (title, author name, tagline) centralized, so that rebranding does not require touching templates.
23. As a reader, I want the home page to list published Posts newest first with title, date, and description, so that I can see what is new at a glance.
24. As a reader, I want each listing entry to link to its Post, so that I can open what interests me.
25. As a reader, I want Post pages to show the title, publication date, and full body in a comfortable reading layout, so that long-form writing is pleasant to read.
26. As a reader, I want a header with the site title linking home and a link to the About Page, so that I can move around the site easily.
27. As a reader, I want the light or dark theme to follow my operating system preference automatically, so that the site matches my environment without a toggle.
28. As a reader, I want sufficient contrast and legible type in both themes, so that the site is comfortable in bright and dark settings.
29. As a reader, I want the layout to be responsive and readable on phones and desktops, so that I can read anywhere.
30. As a reader, I want long lines constrained to a comfortable measure with generous spacing, so that reading does not fatigue my eyes.
31. As a reader, I want wide code blocks to scroll horizontally inside their block rather than breaking the page layout, so that small screens stay usable.
32. As a reader, I want the site to work fully without client-side JavaScript, so that pages load fast and remain accessible in restrictive environments.
33. As a reader, I want a visible skip link, semantic landmarks, and visible keyboard focus styles, so that I can navigate with a keyboard and assistive technology.
34. As a reader, I want motion to be reduced when I request reduced motion, so that subtle transitions do not bother me.
35. As a reader, I want a clear 404 page with a link back home, so that a bad URL does not dead-end me.
36. As a reader, I want a footer link to the author's GitHub profile, so that I can find the author's other work.
37. As a reader, I want an RSS feed at the expected site-relative `/rss.xml` with autodiscovery in every page's head, so that I can subscribe from a feed reader or by pasting the URL.
38. As a reader, I want the RSS feed to contain full rendered post content, newest first, with absolute links that respect the base path, so that my reader shows complete articles.
39. As a reader, I want each page to have a sensible title, meta description, canonical URL, and Open Graph tags, so that links shared on social platforms preview cleanly.
40. As a search engine or social crawler, I want absolute canonical and Open Graph URLs derived from the configured site origin and base path, so that indexing and previews point to the deployed site.
41. As a reader, I want a favicon in the browser tab, so that the site feels complete.
42. As a maintainer, I want the deploy workflow to use least-privilege permissions and the official Pages artifact flow, so that deployment is secure and standard.
43. As a maintainer, I want concurrent deployments to be controlled, so that overlapping pushes do not race each other.
44. As a maintainer, I want the Node version and dependency installation pinned (LTS version and committed lockfile with clean install), so that local and CI builds are reproducible.
45. As a maintainer, I want the seed content (one placeholder Post and one About Page) to demonstrate real Markdown rendering, so that the site is visibly functional immediately.
46. As an automated test suite, I want to assert everything through the site's public output (built files and served responses), so that tests survive internal refactors.

## Implementation Decisions

- **Generator and output:** Astro with static output. No UI framework, no client-side JavaScript bundle required for any feature, and no runtime server.
- **Content model:** Two Markdown content collections with schema-validated front matter.
  - **Post:** required `title`, `description`, `pubDate`; optional `draft` boolean defaulting to false. Identity/slug comes from the filename. Body is Markdown.
  - **Page:** required `title`; optional `description`. Identity/slug comes from the filename. Body is Markdown.
  - **Published Post:** a Post whose `draft` flag is false. Publication determines inclusion in the home listing, RSS feed, and generated routes.
  - **Slug:** lowercase, kebab-case path segment derived from the content filename.
- **Routing:** Home at the base root. Published Posts at `posts/<slug>/`. Pages at `<slug>/` at the base root. A site-relative feed at `rss.xml`. A static 404 page. Page slugs that would collide with reserved top-level routes are rejected or avoided by convention documented in the README.
- **Draft behavior:** Production build excludes draft Posts from routes, home listing, and feed; the local dev server exposes them so the author can preview. Pages do not have a draft flag.
- **Ordering:** Home listing and RSS order Posts by `pubDate` descending, with a deterministic tie-breaker by slug.
- **Configuration:** One central configuration exposes canonical site origin, base path, site title, tagline, author name, and footer GitHub link. Every absolute/relative URL, asset path, canonical link, feed item link, and internal link uses a single URL helper that applies the base path. No hard-coded origin or base path in templates.
- **Site identity defaults:** Title "Prateek Chaplot", author "Prateek Chaplot", placeholder tagline about writing on software and other things, footer link to `https://github.com/prateekchaplot`, English document language.
- **Layout and components:** A shared base layout owns the document head (title, description, canonical, Open Graph, RSS autodiscovery, favicon, viewport), skip link, header (site title link home, About link), main landmark, and footer (GitHub link). Reusable pieces for post listing items and prose typography. Semantic HTML throughout.
- **Styling:** Hand-written CSS only — no CSS framework — with design tokens as custom properties for color, spacing, type, and measure. Light and dark token sets selected via `prefers-color-scheme`, with `color-scheme` declared. Neutral near-monochrome palette plus one subtle warm accent for links and focus. System sans-serif stack for text and system monospace for code; no webfonts. Reading measure approximately 65–70 characters, generous whitespace, responsive layout, reduced-motion handling, visible focus styles, horizontally scrollable code blocks.
- **Theme switching:** Automatic via CSS media query only; no manual toggle and no theme script.
- **Syntax highlighting:** Build-time highlighting producing light and dark token styles that follow the same `prefers-color-scheme` switch. No client-side highlighter script.
- **RSS:** RSS 2.0 at the configured base path `rss.xml`, built from published Posts sorted newest first, containing full rendered post HTML and absolute links. Every page declares the feed via a `<link rel="alternate" type="application/rss+xml">` autodiscovery tag.
- **SEO/meta:** Per-page title and description, absolute canonical URL, Open Graph `title`, `description`, `type`, `url`, and `site_name`. No custom-generated OG images in this version.
- **404:** Static 404 page using the shared layout, with a message and a home link that respects the base path.
- **Favicon:** Minimal SVG favicon served as a static public asset.
- **Seed content:** An About Page and one placeholder Post demonstrating headings, lists, links, inline code, blockquote, and a fenced code block.
- **Testing harness:** See Testing Decisions. Executed through a single npm test script that builds the site and inspects its public output.
- **Deployment:** GitHub Actions workflow triggered on push to `main` and `workflow_dispatch`. Uses npm with a committed lockfile, Node LTS, the official GitHub Pages artifact build/deploy actions, permissions limited to reading contents and writing Pages plus the Pages id token, and a concurrency group to serialize deployments. The workflow does not enable Pages itself; the README instructs the maintainer to set the repository's Pages source to GitHub Actions once.
- **Repository hygiene:** npm with committed lockfile, pinned Node LTS version for local and CI consistency, package scripts for dev/build/preview/test, and ignores for build output, dependencies, and local scratch files as appropriate (without ignoring tracked project docs).
- **README:** Setup prerequisites, local dev/build/preview/test commands, how to author a Post and Page (required front matter, draft flag, slug/URL rules), how deployment works and the one-time Pages source setting, and how to switch to a custom domain or different base path.

## Testing Decisions

- **What makes a good test:** Tests assert only on external, user-observable behavior through the site's public seam: emitted build files and HTTP responses from the served site. They must not import or inspect internal modules, component internals, or exact CSS values. No unit tests of internal helper modules.
- **Single seam:** The built/served site's public output. Tests run a production build, then inspect emitted files; draft-visibility-in-dev checks the running local dev server over HTTP. All tests live behind one npm test entry point using the Node LTS built-in test runner (no browser automation or test framework), with a minimal HTML parsing helper if needed.
- **Modules/behaviors covered at that seam:**
  - Production build completes successfully with the repository content.
  - Home output lists published Posts newest first with title, date, description, and correct base-prefixed links; drafts are absent.
  - Every published Post has an emitted route that renders its title, date, and Markdown body, including highlighted code markup.
  - Every Page has an emitted route rendering its title and rendered content (About reachable at `/about/`).
  - RSS output is well-formed, contains full rendered content for only published Posts in newest-first order, and uses absolute links that include the base path.
  - 404 output exists with a working home link.
  - Head metadata includes title, description, canonical, Open Graph tags, and RSS autodiscovery with base-prefixed URLs.
  - Local links and asset references in emitted pages resolve to emitted files (or valid fragments) under the base path.
  - With a temporary draft Post fixture present: a production build emits no route for it and excludes it from home and RSS; the dev server serves that draft.
  - Build output is deterministic: rebuilding unchanged content yields the same routes and ordering.
- **Test stability against real content:** Tests should derive expectations from the repository's content files at test time (for example, expected ordering and links) rather than hard-coding the seed Post's title, so author edits do not break tests. Temporary fixtures must be cleaned up after tests even on failure.
- **Prior art:** None — this is the first test suite in the repository.

## Out of Scope

- Tags, categories, series, or any taxonomy pages.
- Search, pagination, related posts, reading time, or table of contents.
- Comments, newsletter signup, analytics, or any third-party tracking.
- A CMS or web authoring UI; authoring is Markdown in git only.
- A manual light/dark theme toggle or persisted theme preference.
- Custom-generated Open Graph images or image optimization pipelines beyond standard Markdown rendering.
- Custom domain purchase/configuration or DNS/HTTPS setup; only making the config switch straightforward is in scope.
- Scheduled publishing (future-dated posts are treated as published based on the draft flag alone).
- Draft flags for Pages, multiple authors, internationalization, or multi-language content.
- Automated visual-regression, browser-based accessibility, or responsive-layout tests; these remain manual checks.
- Meta-tooling for creating Posts via CLI/generator.

## Further Notes

- Canonical domain vocabulary for this work: **Post**, **Page**, **Draft** (a Post flagged unpublished), **Published Post**, **Slug**, **Base path**. The spec deliberately avoids synonyms such as "article" or "entry" for Post.
- The deployment workflow can be committed before GitHub Pages is enabled; deployment will succeed only after the maintainer sets the repository Pages source to GitHub Actions. This is expected and documented in the README.
- The default deployed URL is `https://prateekchaplot.github.io/blog/`; the site origin is `https://prateekchaplot.github.io` and the base path is `/blog`.
