import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { parseFrontmatter } from 'astro/markdown';
import { PERSON_ID, WEBSITE_ID, graph, person, toolNodes, website } from '../entities';
import { toolMetadata } from '../metadata';

describe('person', () => {
  it('is exactly the Person published on suprabhat-dev.com', () => {
    expect(person()).toStrictEqual({
      '@type': 'Person',
      '@id': 'https://suprabhat-dev.com/#person',
      url: 'https://suprabhat-dev.com/',
      name: 'Suprabhat Kumar',
      sameAs: [
        'https://x.com/SuprabhatKarn97',
        'https://dev.to/suprabhat02',
        'https://suprabhatkumar.hashnode.dev',
        'https://www.linkedin.com/in/suprabhatkumar/',
        'https://github.com/suprabhat02',
        'https://www.npmjs.com/~suprabhat02',
      ],
    });
  });
});

describe('graph', () => {
  it('puts the Person and the WebSite first and links the WebSite to the Person by @id', () => {
    const doc = graph([{ '@type': 'Thing', '@id': 'https://example.com/#x' }], 'https://example.com/', []);
    expect(doc['@context']).toBe('https://schema.org');
    expect(doc['@graph'].map((n) => n['@id'])).toEqual([PERSON_ID, WEBSITE_ID, 'https://example.com/#x']);
    expect(website().publisher).toEqual({ '@id': PERSON_ID });
  });

  const dir = new URL('../../../content/tools/', import.meta.url);
  for (const file of readdirSync(dir).filter((entry) => entry.endsWith('.md'))) {
    it(`resolves every entity reference exactly once with ISO dates for ${file}`, () => {
      const { frontmatter } = parseFrontmatter(readFileSync(new URL(file, dir), 'utf8'));
      const tool = toolMetadata.parse(frontmatter);
      const path = `/${tool.slug}/`;
      const url = new URL(path, WEBSITE_ID).href;
      const doc = graph(toolNodes(url, tool), url, [
        { name: 'Home', path: '/' },
        { name: 'Tools', path: '/tools/' },
        { name: tool.title, path },
      ]);
      const ids: string[] = [];
      const refs: string[] = [];
      function visit(value: unknown): void {
        if (!value || typeof value !== 'object') return;
        if ('@id' in value && typeof value['@id'] === 'string') {
          (Object.keys(value).length === 1 ? refs : ids).push(value['@id']);
        }
        for (const [key, child] of Object.entries(value)) {
          if (key === 'datePublished' || key === 'dateModified') {
            expect(child).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(new Date(child).toISOString().slice(0, 10)).toBe(child);
          }
          visit(child);
        }
      }
      visit(doc);
      expect(new Set(ids).size).toBe(ids.length);
      expect(refs.filter((id) => !ids.includes(id))).toEqual([]);
    });
  }
});
