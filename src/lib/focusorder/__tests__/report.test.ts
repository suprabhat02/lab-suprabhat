import { describe, expect, it } from 'vitest';
import { parseHtml } from '../../accname/adapters/parse5';
import { analyze, DEFAULT_HTML } from '../model';
import { toMarkdown } from '../report';

function trace(html: string) {
  const result = analyze(html, parseHtml);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('toMarkdown', () => {
  it('reports every stop, skipped element and check of the default markup', () => {
    const model = trace(DEFAULT_HTML);
    const md = toMarkdown(model, 'https://lab.suprabhat-dev.com/focus-order/?s=abc');
    expect(md.startsWith('## Focus Order Trace report\n')).toBe(true);
    expect(md).toContain('Open this trace: https://lab.suprabhat-dev.com/focus-order/?s=abc');
    expect(md.split('\n').filter((line) => /^\| \d+ \|/.test(line))).toHaveLength(model.stops.length);
    const skipped = md.split('### Focusable but skipped by Tab')[1]?.split('###')[0] ?? '';
    expect(skipped.split('\n').filter((line) => line.startsWith('- '))).toHaveLength(model.skipped.length);
    const checks = md.split('### Checks and fixes')[1] ?? '';
    expect(checks.split('\n').filter((line) => line.startsWith('- **'))).toHaveLength(model.checks.length);
    for (const check of model.checks) expect(md).toContain(`[WCAG ${check.wcag}]`);
  });

  it('keeps hostile names inside their table cell', () => {
    const md = toMarkdown(trace('<button>a | b `c`</button>'), null);
    const row = md.split('\n').find((line) => line.startsWith('| 1 |')) ?? '';
    expect(row.split(/(?<!\\)\|/).length - 2).toBe(4);
    expect(md).toContain('too long for a share link');
  });

  it('says so when there is nothing to report', () => {
    const md = toMarkdown(trace('<p>Text only</p>'), null);
    expect(md).toContain('No Tab stops in this markup.');
    expect(md).not.toContain('### Focusable but skipped by Tab');
  });
});
