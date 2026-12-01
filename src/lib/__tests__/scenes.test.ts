import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCENE_SLUGS, isSceneSlug, sceneFor } from '../scenes';

const toolsDir = new URL('../../content/tools/', import.meta.url);
const slugs = readdirSync(toolsDir)
  .filter((file) => file.endsWith('.md'))
  .map((file) => /^slug:\s*(\S+)/m.exec(readFileSync(new URL(file, toolsDir), 'utf8'))?.[1]);

describe('card scene registry', () => {
  it('has a scene for every tool in the collection, and nothing else', () => {
    expect(slugs.length).toBeGreaterThan(0);
    for (const slug of slugs) expect(slug && isSceneSlug(slug), String(slug)).toBe(true);
    expect([...SCENE_SLUGS].sort()).toEqual([...slugs].sort());
  });

  it('fails closed for a tool without a scene', () => {
    expect(() => sceneFor('contrast')).toThrow('No card scene for tool "contrast"');
    expect(sceneFor('specificity')).toBe('specificity');
  });
});
