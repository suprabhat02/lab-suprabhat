import { describe, expect, it } from 'vitest';
import { calculate } from '../../cascade/specificity';
import { buildContender } from '../model';
import { playgroundReport, selectorBreakdown } from '../report';

describe('selectorBreakdown', () => {
  it('lists every part and ends with the total', () => {
    const result = calculate('#nav > a.active');
    if (!result.ok) throw new Error('parse');
    const first = result.value[0];
    if (!first) throw new Error('empty');
    const md = selectorBreakdown(first);
    const rows = md.split('\n').filter((line) => /^\| (?!Part \||---)/.test(line));
    expect(rows).toHaveLength(first.parts.length + 1);
    expect(rows.at(-1)).toContain("`(1,1,1)`");
    for (const row of rows) expect(row.split(/(?<!\\)\|/).length - 2).toBe(6);
  });
});

describe('playgroundReport', () => {
  it('gives each selector in a list its own section, with no URL', () => {
    const md = playgroundReport(buildContender('a:hover, #main [data-x="a|b"]', calculate));
    expect(md.startsWith('## Selector Playground report\n')).toBe(true);
    expect(md).toContain('A selector list of 2.');
    expect(md.match(/^### /gm)).toHaveLength(2);
    expect(md).not.toMatch(/https?:\/\//);
  });

  it('reports a parse error instead of a breakdown', () => {
    const md = playgroundReport(buildContender('a[', calculate));
    expect(md).toContain('does not parse');
    expect(md).not.toContain('###');
  });
});
