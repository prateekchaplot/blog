import type { APIRoute } from 'astro';
import { buildFeed } from '../lib/feed';
import { getPublishedPosts } from '../lib/posts';

/**
 * The site's RSS 2.0 feed. Static output emits this endpoint at `rss.xml`,
 * which GitHub Pages serves under the configured base path.
 */
export const GET: APIRoute = async () => {
  // The feed always contains Published Posts only; the dev server does not
  // expose Drafts here even though it shows them in its local preview.
  const posts = await getPublishedPosts();

  return new Response(buildFeed(posts), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
