import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { rejectReservedPageSlug, slugFromEntry } from './lib/slugs';

const posts = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/posts',
    // Derive the slug (entry id) from the filename alone, ignoring any
    // front matter `slug` value.
    generateId: ({ entry }) => slugFromEntry(entry),
  }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    pubDate: z.coerce.date(),
    draft: z.boolean().default(false),
  }),
});

const pages = defineCollection({
  loader: glob({
    pattern: '*.md',
    base: './src/content/pages',
    // Pages live at the site root, so their Slug is the filename alone.
    generateId: ({ entry }) => {
      const slug = slugFromEntry(entry);
      rejectReservedPageSlug(slug, entry);
      return slug;
    },
  }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1).optional(),
  }),
});

export const collections = { posts, pages };
