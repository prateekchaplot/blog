import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from '../config';

export type Post = CollectionEntry<'posts'>;

/** Returns published Posts, newest first, with a deterministic slug tie-breaker. */
export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection('posts');
  return posts.sort(
    (a, b) =>
      b.data.pubDate.valueOf() - a.data.pubDate.valueOf() ||
      a.id.localeCompare(b.id),
  );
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
