# blog

## Authoring Pages

A Page is a Markdown file in `src/content/pages/`. Its filename becomes its
**Slug**, which appears at the site root under the configured base path. For
example, `about.md` is published at `/blog/about/`.

Page front matter requires a non-empty `title`. `description` is optional.

Keep Page filenames lowercase and kebab-case (`my-page.md`), matching the site's
Slug rules. The following top-level Slugs are reserved and cause the build to
fail with an explanatory error:

- `posts` — the Posts namespace
- `rss.xml` — the RSS feed
- `404` — the not-found route
- `index` — the home route
- `_astro` — generated asset directory

Rename a Page file rather than using one of these names.
