import { site, url } from '../config';
import { postPath, type Post } from './posts';

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const textElement = (name: string, value: string): string =>
  `<${name}>${escapeXml(value)}</${name}>`;

const cdata = (value: string): string =>
  `<![CDATA[${value.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;

const decodeXmlAttribute = (value: string): string =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * Resolve a URL found in rendered Post HTML. Root-relative URLs go through
 * the site URL helper so they carry the base path; other relative URLs resolve
 * against the Post's absolute URL, matching how the same HTML behaves on the
 * site. Fragments and empty values stay untouched.
 */
const absoluteReference = (reference: string, baseUrl: string): string => {
  if (reference === '' || reference.startsWith('#')) return reference;
  if (reference.startsWith('/') && !reference.startsWith('//')) {
    return url(reference, { absolute: true });
  }

  try {
    return new URL(reference, baseUrl).href;
  } catch {
    return reference;
  }
};

/**
 * Rewrite hrefs and srcs in rendered Post HTML so feed readers see absolute
 * URLs instead of resolving relative references against their own origin.
 */
const absoluteHtmlReferences = (html: string, baseUrl: string): string =>
  html.replace(
    /(\s(?:href|src)=)(["'])(.*?)\2/gi,
    (_match, prefix: string, quote: string, value: string) => {
      const reference = absoluteReference(decodeXmlAttribute(value), baseUrl);
      return `${prefix}${quote}${escapeXml(reference)}${quote}`;
    },
  );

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
  const content = absoluteHtmlReferences(renderedHtml(post), link);

  return `    <item>
      ${textElement('title', post.data.title)}
      ${textElement('link', link)}
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      ${textElement('pubDate', post.data.pubDate.toUTCString())}
      ${textElement('description', post.data.description)}
      <content:encoded>${cdata(content)}</content:encoded>
    </item>`;
};

/** Serializes Published Posts, newest first, into the site's RSS 2.0 feed. */
export function buildFeed(posts: Post[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    ${textElement('title', site.title)}
    ${textElement('description', site.tagline)}
    ${textElement('link', url('/', { absolute: true }))}
    ${textElement('language', 'en')}
${posts.map(feedItem).join('\n')}
  </channel>
</rss>`;
}
