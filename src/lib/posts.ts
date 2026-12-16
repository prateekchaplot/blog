import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from '../config';

export type Post = CollectionEntry<'posts'>;

/** True for a Published Post: a Post not flagged as a Draft. */
function isPublished(post: Post): boolean {
  return !post.data.draft;
}

/** Orders Slugs by code unit, independent of the runtime's locale. */
function compareSlugs(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Returns every Post, newest first, with a deterministic slug tie-breaker. */
async function getPostsNewestFirst(): Promise<Post[]> {
  const posts = await getCollection('posts');
  return posts.sort(
    (a, b) =>
      b.data.pubDate.valueOf() - a.data.pubDate.valueOf() ||
      compareSlugs(a.id, b.id),
  );
}

/** Returns Published Posts, newest first, with a deterministic slug tie-breaker. */
export async function getPublishedPosts(): Promise<Post[]> {
  return (await getPostsNewestFirst()).filter(isPublished);
}

/**
 * Returns the Posts visible in the current environment. The local dev server
 * also exposes Drafts so the author can preview them; production builds expose
 * only Published Posts.
 */
export async function getVisiblePosts(): Promise<Post[]> {
  return import.meta.env.DEV ? getPostsNewestFirst() : getPublishedPosts();
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

export function formatPostDate(date: Date): string {
  return dateFormatter.format(date);
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function postPath(slug: string): string {
  return url(`/posts/${slug}/`);
}
