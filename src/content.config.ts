import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { toolMetadata } from './lib/seo/metadata';

const tools = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tools' }),
  schema: toolMetadata.extend({
    status: z.enum(['live', 'in-progress']),
    // An enum, not a string: each category needs an icon (src/lib/icons.ts), so a new one fails the build.
    category: z.enum(['CSS', 'Accessibility', 'HTML']),
    order: z.number().int().nonnegative(),
    navLabel: z.string().min(1),
    related: z.array(reference('tools')).min(2).max(3),
    ogTitle: z.string().optional(),
  }),
});

export const collections = { tools };
