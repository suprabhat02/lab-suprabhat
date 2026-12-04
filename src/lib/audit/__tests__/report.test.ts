import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_CSS } from '../model';
import { toMarkdown } from '../report';

function audit(css: string) {
  const result = analyze(css);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const rows = (md: string, heading: string) =>
  (md.split(heading)[1]?.split('###')[0] ?? '')
    .split('\n')
    .filter((line) => /^\| (?!Selector \||Measure \||---)/.test(line));

describe('toMarkdown', () => {
  it('reports numbers, the heaviest selectors, every finding group and the layers', () => {
    const model = audit(DEFAULT_CSS);
    const md = toMarkdown(model, 'https://lab.suprabhat-dev.com/stylesheet-audit/?s=abc');
    expect(md.startsWith('## Stylesheet Audit report\n')).toBe(true);
    expect(md).toContain('Open this audit: https://lab.suprabhat-dev.com/stylesheet-audit/?s=abc');
    expect(rows(md, '### The stylesheet in numbers')).toHaveLength(6);
    const heaviest = rows(md, '### Highest specificity');
    expect(heaviest).toHaveLength(Math.min(10, model.entries.length));
    expect(heaviest[0]).toContain(model.metrics.maximum?.selector.split(' ')[0]);
    for (const [key, count] of Object.entries(model.issues.counts)) {
      if (count > 0) expect(md).toMatch(new RegExp(`#### [^\\n]+: ${count}\\n`));
      void key;
    }
    expect(md).toContain('1. `base`');
  });

  it('caps long groups and keeps hostile selectors inside their cell', () => {
    const css = Array.from({ length: 30 }, (_, i) => `#a${i} [data-x="a|b"] { color: red !important; }`).join(
      '\n',
    );
    const md = toMarkdown(audit(css), null);
    expect(md).toContain('…and 10 more.');
    for (const line of rows(md, '### Highest specificity')) {
      expect(line.split(/(?<!\\)\|/).length - 2).toBe(4);
    }
    expect(md).toContain('too long for a share link');
  });

  it('says so when there is nothing to find', () => {
    expect(toMarkdown(audit('a { color: red; }'), null)).toContain('No findings in this stylesheet.');
  });
});
