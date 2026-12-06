import { describe, expect, it } from 'vitest';
import { parseHtml } from '../../accname/adapters/parse5';
import { EXAMPLES } from '../examples';
import { analyze } from '../model';
import { encodeState, SHARE_VERSION } from '../share';

const codes = (html: string) => {
  const result = analyze(html, parseHtml);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.checks.map((check) => check.code);
};
const expected: Record<string, string> = {
  'positive-tabindex': 'positive-tabindex',
  'icon-button': 'no-name',
  'clickable-div': 'no-role',
  'hidden-link': 'hidden-from-readers',
};

describe('focus order examples', () => {
  it.each(EXAMPLES)('$id shows what its label promises and fits in a share link', (example) => {
    expect(codes(example.input)).toContain(expected[example.id]);
    expect(encodeState({ v: SHARE_VERSION, html: example.input }).ok).toBe(true);
  });

  it('has unique ids and labels', () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
    expect(new Set(EXAMPLES.map((e) => e.label)).size).toBe(EXAMPLES.length);
  });
});
