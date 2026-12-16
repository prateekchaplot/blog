import type { APIRoute } from 'astro';
import { site, url } from '../config';
import { getPublishedPosts, postPath, type Post } from '../lib/posts';

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const element = (name: string, value: string): string =>
  `<${name}>${escapeXml(value)}</${name}>`;

const cdata = (value: string): string =>
  `<![CDATA[${value.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;

const renderedHtml = (post: Post): string => {
  const html = post.rendered?.html;

  if (html === undefined) {
    throw new Error(
      `Post "${post.id}" has no rendered HTML, so the RSS feed cannot include its full content.`,
    );
  }

  return html;
};

const feedItem = (post: Post): string => {
  const link = url(postPath(post.id), { absolute: true });

  return `    <item>
      ${element('title', post.data.title)}
      ${element('link', link)}
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      ${element('pubDate', post.data.pubDate.toUTCString())}
      ${element('description', post.data.description)}
      <content:encoded>${cdata(renderedHtml(post))}</content:encoded>
    </item>`;
};

/**
 * The site's RSS 2.0 feed. Static output emits this endpoint at `rss.xml`,
 * which GitHub Pages serves under the configured base path.
 */
export const GET: APIRoute = async () => {
  // The feed always contains Published Posts only; the dev server does not
  // expose Drafts here even though it shows them in its local preview.
  const posts = await getPublishedPosts();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    ${element('title', site.title)}
    ${element('description', site.tagline)}
    ${element('link', url('/', { absolute: true }))}
    ${element('language', 'en')}
${posts.map(feedItem).join('\n')}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
