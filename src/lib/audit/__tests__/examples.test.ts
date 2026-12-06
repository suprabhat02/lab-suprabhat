import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../examples';
import { analyze } from '../model';
import { encodeState } from '../share';

const run = (id: string) => {
  const example = EXAMPLES.find((e) => e.id === id);
  if (!example) throw new Error(id);
  const result = analyze(example.input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe('stylesheet audit examples', () => {
  it('counts the !important declarations', () =>
    expect(run('important-race').issues.counts.important).toBe(3));

  it('flags ID weight', () => expect(run('id-heavy').issues.counts['id-selector']).toBeGreaterThan(0));

  it('lists the layers in order', () =>
    expect(run('layers').layers).toEqual(['reset', 'framework', 'components']));

  it('flags the duplicate and the deep selector', () => {
    const counts = run('duplicates').issues.counts;
    expect(counts['duplicate-selector']).toBeGreaterThan(0);
    expect(counts['deep-selector']).toBeGreaterThan(0);
  });

  it('every example fits in a share link', () => {
    for (const example of EXAMPLES) expect(encodeState({ v: 1, css: example.input }).ok).toBe(true);
  });
});
