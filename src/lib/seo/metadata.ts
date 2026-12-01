import { z } from 'astro/zod';

export const toolMetadata = z.object({
  title: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  summary: z.string().min(148).max(160),
  keywords: z.array(z.string()),
  publishedAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  explainerTitle: z.string().min(1),
  term: z.string().min(1),
  citations: z.array(z.url({ protocol: /^https$/ })).min(1),
});

export type ToolMetadata = z.infer<typeof toolMetadata>;
