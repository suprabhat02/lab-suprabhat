import { describe, expect, it } from 'vitest';
import { calculate } from '../../cascade/specificity';
import { buildContender, buildDuel } from '../model';
import { DEFAULT_INPUTS } from '../defaults';
import { duelReport, playgroundReport, selectorBreakdown } from '../report';

describe('selectorBreakdown', () => {
  it('lists every part and ends with the total', () => {
    const result = calculate('#nav > a.active');
    if (!result.ok) throw new Error('parse');
    const first = result.value[0];
    if (!first) throw new Error('empty');
    const md = selectorBreakdown(first);
    const rows = md.split('\n').filter((line) => /^\| (?!Part \||---)/.test(line));
    expect(rows).toHaveLength(first.parts.length + 1);
    expect(rows.at(-1)).toContain('`(1,1,1)`');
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

describe('duelReport', () => {
  it('reports the verdict, every selector, the fixes and every breakdown', () => {
    const duel = buildDuel(DEFAULT_INPUTS.selectors, calculate);
    const md = duelReport(duel, 'https://lab.suprabhat-dev.com/specificity/?s=abc');
    expect(md.startsWith('## CSS Specificity Wars report\n')).toBe(true);
    expect(md).toContain('https://lab.suprabhat-dev.com/specificity/?s=abc');
    const selectorRows = (md.split('### Selectors')[1]?.split('###')[0] ?? '')
      .split('\n')
      .filter((line) => /^\| \d+ \|/.test(line));
    expect(selectorRows).toHaveLength(duel.contenders.length);
    expect(selectorRows.filter((row) => row.includes('| Wins'))).toHaveLength(1);
    if (duel.suggestions.length)
      expect(md).toContain(`### How to make selector ${(duel.targetIndex ?? 0) + 1} win`);
    expect(md.match(/^#### Selector \d+:/gm)?.length).toBeGreaterThanOrEqual(duel.contenders.length);
  });

  it('marks invalid selectors and gives no verdict', () => {
    const md = duelReport(buildDuel(['a', 'b['], calculate), null);
    expect(md).toContain('Fix selector 2 to see who wins.');
    expect(md).toMatch(/\| 2 \| `b\[` \| Invalid \|/);
    expect(md).not.toContain('### How to make');
    expect(md).toContain('too long for a share link');
  });
});
