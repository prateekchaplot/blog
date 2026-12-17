# 08: GitHub Pages deployment workflow and README

**What to build:** Automated deployment to GitHub Pages and complete repository documentation. A GitHub Actions workflow triggers on push to `main` and `workflow_dispatch`, installs dependencies with npm clean-install on pinned Node LTS, builds the site, and deploys using the official GitHub Pages artifact build/deploy actions with least-privilege permissions and a concurrency group that prevents racing deployments. The workflow fails deployment when the build or tests fail and does not attempt to enable Pages itself. The README explains prerequisites, local dev/build/preview/test commands, how to author a Post and a Page (required front matter, draft flag, slug and URL rules, reserved Page slugs), how deployment works, the one-time manual step of setting the repository Pages source to GitHub Actions, and how to switch to a custom domain or different base path.

**Blocked by:** 01 (Walking skeleton: Astro site shell at base path with build-output test harness), 02 (Publish a Post from Markdown), 03 (Standalone Pages and the About page), 04 (Post ordering and Draft visibility), 05 (Editorial design, automatic themes, and code highlighting), 06 (RSS feed with full content and autodiscovery), 07 (SEO metadata, favicon, and 404 page).

**Status:** resolved

- [x] Deployment workflow triggers on push to `main` and manual dispatch, uses npm clean-install on pinned Node LTS, and deploys with the official GitHub Pages artifact build/deploy actions.
- [x] Workflow declares least-privilege permissions (read contents, write Pages, Pages id token), serializes concurrent deployments, and does not deploy when the build or test step fails.
- [x] README documents prerequisites, local commands, authoring Posts and Pages with front matter/draft/slug rules, deployment behavior, enabling the GitHub Actions Pages source, and switching canonical origin/base path for a custom domain.
- [x] Running the documented test and production build commands locally succeeds and yields the complete site under the configured base path.
- [x] The workflow deliberately does not enable GitHub Pages itself; the manual repository setting is called out as the one-time setup step.

## Comments

- Added `.github/workflows/deploy.yml`: triggers on push to `main` and `workflow_dispatch`, declares `contents: read` / `pages: write` / `id-token: write`, and uses a `pages` concurrency group with `cancel-in-progress: false` so deployments queue instead of racing. The build job runs `npm ci`, `npm test`, then a final `npm run build` so the uploaded `dist/` is a clean production build rather than whatever the fixture-based test suite leaves behind. It uploads with `actions/upload-pages-artifact@v5`; the deploy job uses `actions/deploy-pages@v5` under the `github-pages` environment.
- Node is pinned via `.nvmrc` (`22.14.0`) using `actions/setup-node@v7` with npm caching. The workflow deliberately omits `actions/configure-pages`, so it cannot attempt to enable Pages; deployment fails until the repository Pages source is set to GitHub Actions.
- Rewrote `README.md` with prerequisites, local commands (including the `/blog/` dev/preview URLs), Post and Page authoring rules (front matter, slug derivation, Draft behavior, ordering, reserved Page slugs, required About Page), configuration, deployment behavior, the one-time Pages source setup, and custom-domain/base-path switching.
- Verified with `npm run check` (0 errors), `npm test` (27 passing), and `npm run build` (complete output under `/blog`: home, Post, About, RSS, 404, favicon, stylesheet).
- Review fixes: scoped `pages: write` and `id-token: write` to the deploy job so the build job only has `contents: read`; corrected README wording about supported relative links, nested Post directories (not supported), stale fixture output after `npm test`, and which links the URL helper generates.

