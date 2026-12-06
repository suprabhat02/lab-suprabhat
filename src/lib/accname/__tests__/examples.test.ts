import { describe, expect, it } from 'vitest';
import { parseHtml } from '../adapters/parse5';
import { EXAMPLES } from '../examples';
import { analyze } from '../model';
import { encodeState, SHARE_VERSION } from '../share';

const example = (id: string) => {
  const found = EXAMPLES.find((e) => e.id === id);
  if (!found) throw new Error(`No example ${id}`);
  return found;
};
const run = (html: string, element = 0) => {
  const result = analyze(html, element, parseHtml);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe('accessible name examples', () => {
  it('flags the label-in-name mismatch', () => {
    const model = run(example('label-in-name').input);
    expect(model.name.value).toBe('Submit form');
    expect(model.checks.map((c) => c.code)).toContain('label-in-name');
  });

  it('names the input from aria-labelledby, not its label', () => {
    const chosen = example('labelledby-wins');
    const model = run(chosen.input, chosen.element);
    expect(model.node.tag).toBe('input');
    expect(model.name.value).toBe('Shipping address');
    expect(model.name.source).toBe('aria-labelledby');
  });

  it('falls back to the placeholder and warns', () => {
    const model = run(example('placeholder').input);
    expect(model.name.value).toBe('Email address');
    expect(model.checks.map((c) => c.code)).toContain('fallback-name');
  });

  it('reports the missing reference on the input', () => {
    const model = run(example('broken-reference').input);
    expect(model.node.tag).toBe('input');
    expect(model.checks.map((c) => c.code)).toContain('missing-reference');
  });

  it('every example fits in a share link and ids are unique', () => {
    for (const example of EXAMPLES) {
      expect(encodeState({ v: SHARE_VERSION, html: example.input, element: example.element ?? 0 }).ok).toBe(
        true,
      );
    }
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
  });
});
