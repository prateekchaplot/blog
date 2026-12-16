import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const slugifySegment = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const posts = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/posts',
    // Derive the slug (entry id) from the filename alone, ignoring any
    // front matter `slug` value.
    generateId: ({ entry }) =>
      entry
        .replace(/\.[^./\\]+$/, '')
        .split(/[\\/]/)
        .map(slugifySegment)
        .join('/'),
  }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    pubDate: z.coerce.date(),
  }),
});

export const collections = { posts };
