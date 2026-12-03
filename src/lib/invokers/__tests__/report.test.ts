import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_HTML } from '../model';
import { toMarkdown } from '../report';

function map(html: string) {
  const result = analyze(html);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('toMarkdown', () => {
  it('reports every row, finding and target of the default markup', () => {
    const model = map(DEFAULT_HTML);
    const md = toMarkdown(model, 'https://lab.suprabhat-dev.com/popover-wiring/?s=abc');
    expect(md.startsWith('## Popover Wiring Map report\n')).toBe(true);
    expect(md).toContain('Open this map: https://lab.suprabhat-dev.com/popover-wiring/?s=abc');
    const tableRows = md.split('\n').filter((line) => /^\| \d+ \|/.test(line));
    expect(tableRows).toHaveLength(model.rows.length);
    for (const finding of model.findings) expect(md).toContain(`\`${finding.code}\``);
    const targets = md.split('### Stacking and dismissal')[1] ?? '';
    expect(targets.split('\n').filter((line) => line.startsWith('- **'))).toHaveLength(model.targets.length);
    expect(md.endsWith('\n')).toBe(true);
  });

  it('keeps hostile names inside their table cell', () => {
    const md = toMarkdown(
      map('<button popovertarget="p">a | b `c`\nd</button><div id="p" popover></div>'),
      null,
    );
    const row = md.split('\n').find((line) => line.startsWith('| 1 |')) ?? '';
    // Six columns: the escaped pipe in the name does not add one.
    expect(row.split(/(?<!\\)\|/).length - 2).toBe(6);
    expect(md).toContain('too long for a share link');
  });

  it('says so when there is nothing to report', () => {
    const md = toMarkdown(map('<p>Plain text</p>'), null);
    expect(md).toContain('No declarative invoker attributes found');
    expect(md).toContain('No wiring issues found');
    expect(md).toContain('No popovers or dialogs found.');
  });
});
