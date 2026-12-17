# Prateek Chaplot — blog

A small personal blog built with [Astro](https://astro.build/) and deployed to
GitHub Pages at <https://prateekchaplot.github.io/blog/>.

Writing is Markdown in this repository: add a file, push to `main`, and the
site rebuilds and deploys. The site is fully static, ships no client-side
JavaScript, follows the reader's light/dark preference, and exposes an RSS
feed with full post content.

## Prerequisites

- **Node.js 22.14.0** (the LTS version pinned in [`.nvmrc`](.nvmrc)). With
  [nvm](https://github.com/nvm-sh/nvm), run `nvm use` in the repository root.
- **npm 9.6.5 or newer** (Node 22.14.0 bundles npm 10).
- Git.

## Local development

Install the exact dependency tree from the committed lockfile:

```sh
npm ci
```

| Command           | What it does                                                          |
| ----------------- | --------------------------------------------------------------------- |
| `npm run dev`     | Start the dev server at <http://localhost:4321/blog/>.                |
| `npm run build`   | Build the production site into `dist/`.                               |
| `npm run preview` | Serve the built `dist/` site at <http://localhost:4321/blog/>.        |
| `npm test`        | Build the site and run the full build-output test suite.              |
| `npm run check`   | Run Astro and TypeScript checks.                                      |

The `/blog` prefix in the local URLs is the configured base path; both servers
honor it. `npm run dev` also shows Draft Posts so you can preview work in
progress. The production build (and `npm run preview`, which serves it) leaves
Drafts out entirely.

`npm test` finishes with the output of its last fixture-based build, so run
`npm run build` after it before `npm run preview` if you want to inspect a
clean production build.

## Authoring a Post

Create a Markdown file under `src/content/posts/`, for example
`src/content/posts/hello-world.md`:

```markdown
---
title: Hello, world
description: A short summary shown in the home listing and the RSS feed.
pubDate: 2026-12-01
draft: false
---

## A heading

The body is standard Markdown.
```

| Field         | Required | Rules                                                        |
| ------------- | -------- | ------------------------------------------------------------ |
| `title`       | Yes      | Non-empty string.                                            |
| `description` | Yes      | Non-empty string used in listings and the feed.              |
| `pubDate`     | Yes      | Date, for example `2026-12-01` or an ISO timestamp.          |
| `draft`       | No       | Boolean, default `false`. `draft: true` marks a Draft.       |

**Slug and URL.** The Slug comes from the filename, never from front matter
(a `slug` field is ignored). The filename is lowercased and runs of
non-alphanumeric characters become single hyphens, so `A New Post.md` becomes
`a-new-post`. Posts live directly in `src/content/posts/`; subdirectories are
not supported. Use lowercase kebab-case filenames for predictable URLs. A Post
is published at:

```text
/blog/posts/<slug>/
```

**Drafts.** A Draft is excluded from the production build, the home listing,
and the RSS feed. It is still served by `npm run dev` for previewing. Pages do
not have a draft flag.

**Ordering and dates.** The home listing and feed are ordered by `pubDate`
newest first, with the Slug as a deterministic tie-breaker. A future `pubDate`
is still published; there is no scheduled publishing, only the `draft` flag.

**Markdown.** Standard Markdown works: headings, lists, links, emphasis,
inline code, blockquotes, images, and fenced code blocks. Fenced code blocks
are syntax-highlighted at build time, with light and dark token colors chosen
by the reader's system preference.

**Links and assets.** Internal links and assets must be root-relative and
include the base path, for example `[About](/blog/about/)` or
`![Logo](/blog/favicon.svg)`. Relative links are not rewritten, and the build
tests reject internal references that do not start with the configured base
path. Files in `public/` are served under the base path.

## Authoring a Page

A Page is a standalone Markdown file at the site root, for example
`src/content/pages/about.md`:

```markdown
---
title: About
description: Optional summary for search engines and social previews.
---

I'm Prateek Chaplot, and this is a small place for writing.
```

| Field         | Required | Rules                       |
| ------------- | -------- | --------------------------- |
| `title`       | Yes      | Non-empty string.           |
| `description` | No       | Optional summary.           |

Pages have no `draft` flag and are published at:

```text
/blog/<slug>/
```

Slug rules match Posts, but Pages must live directly in
`src/content/pages/` (no subdirectories), so `about.md` is served at
`/blog/about/`.

**Reserved Page slugs.** These top-level names are owned by the site and fail
the build if used as a Page filename or derived Slug:

- `posts` — the Posts namespace
- `rss.xml` — the RSS feed
- `404` — the not-found route
- `_astro` — Astro's generated asset directory

The check also covers raw filenames such as `rss.xml.md` and `_astro.md`.
Rename the file instead.

**The About Page is required.** The shared header links to `/blog/about/`, so
`src/content/pages/about.md` must exist or the build fails.

Invalid or missing required front matter (including a reserved Page filename)
fails the build with an error naming the file, so broken content cannot deploy
silently.

## Configuration

Site-wide identity and URL settings live in one place, `src/config.ts`:

```ts
export const site: SiteConfig = {
  origin: 'https://prateekchaplot.github.io',
  basePath: '/blog',
  title: 'Prateek Chaplot',
  tagline: 'Writing on software and other things.',
  author: 'Prateek Chaplot',
  githubUrl: 'https://github.com/prateekchaplot',
};
```

Every template-generated internal link and asset path, canonical URL, Open
Graph URL, feed link, and the favicon reference is derived from `origin` and
`basePath` through a single URL helper. Links you write in Markdown are not
rewritten; include the base path yourself (see the authoring sections). The
title, tagline, author, and footer GitHub link come from the same file, so
rebranding does not require touching templates.

## Deployment

Deployment is automated by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

- **Triggers:** every push to `main`, plus manual runs from
  **Actions → Deploy to GitHub Pages → Run workflow**.
- **Steps:** check out the repository, install the pinned Node version from
  `.nvmrc`, run `npm ci`, run `npm test`, build a clean production site, upload
  `dist/` with the official `upload-pages-artifact` action, and deploy with
  `deploy-pages`.
- **Failure behavior:** if the build or any test fails, the job stops before
  uploading, so the previously deployed site stays live.
- **Least privilege:** the build job can read repository contents; only the
  deploy job can write Pages and mint the OIDC token (`pages: write`,
  `id-token: write`). Nothing else is granted.
- **Concurrency:** a `pages` concurrency group serializes runs and never
  cancels a deployment that is already in progress, so overlapping pushes queue
  instead of racing.

### One-time Pages setup

The workflow deliberately does **not** enable GitHub Pages. Enable it once, by
hand, after pushing the repository to GitHub:

1. Open the repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

Until this is set, the build and tests still run, but the deploy step fails and
nothing is published. No further repository configuration is required.

## Switching to a custom domain or different base path

All generated URLs follow `src/config.ts`, so the switch is small.

**A different base path** (for example serving at the domain root):

```ts
basePath: '/',
```

Every generated URL follows. If any Markdown content hard-codes `/blog/...`
root-relative links, update those links to the new prefix. The workflow needs
no changes.

**A custom domain** (or a user site at `https://<user>.github.io/`):

1. In `src/config.ts`, set `origin` to the new canonical origin and set
   `basePath` to `'/'`:

   ```ts
   origin: 'https://example.com',
   basePath: '/',
   ```

2. Update `githubUrl` if the footer link should change.
3. In **Settings → Pages**, enter the custom domain and follow GitHub's DNS
   instructions, then enable **Enforce HTTPS**. DNS, certificates, and domain
   purchase are outside this repository.
4. Optionally commit `public/CNAME` containing the bare domain (for example
   `example.com`) so the deployed artifact also declares it.
5. Push to `main` (or run the workflow manually) to redeploy.

Canonical URLs, Open Graph tags, feed links, and autodiscovery all pick up the
new origin and base path automatically.

## Tests

`npm test` builds the production site and then runs the Node.js test runner
against the emitted output in `dist/`. The suite covers routing, Markdown
rendering, Draft visibility, Post ordering, the RSS feed, SEO/Open Graph
metadata, the favicon, the 404 page, base-path correctness, and build-time code
highlighting. Tests create temporary content fixtures where needed and remove
the source files afterward. The fixture builds themselves can leave output in
`dist/`, so run `npm run build` for a clean production build.
