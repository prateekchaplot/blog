# blog

## Authoring Pages

A Page is a Markdown file in `src/content/pages/`. Its filename becomes its
**Slug**, which appears at the site root under the configured base path. For
example, `about.md` is published at `/blog/about/`.

Page front matter requires a non-empty `title`. `description` is optional.

Keep Page filenames lowercase and kebab-case (`my-page.md`), matching the site's
Slug rules. The following top-level names are reserved by convention and cause
the build to fail with an explanatory error:

- `posts` — the Posts namespace
- `rss.xml` — the RSS feed
- `404` — the not-found route
- `_astro` — generated asset directory

The check uses the filename as well as the derived Slug, so files such as
`rss.xml.md` and `_astro.md` are rejected instead of being silently published
under a normalized Slug. Rename a Page file rather than using one of these
names.
