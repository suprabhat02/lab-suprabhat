import { describe, expect, it } from 'vitest';
import { parseHtml } from '../adapters/parse5';
import { analyze, DEFAULT_HTML } from '../model';
import { toMarkdown } from '../report';

function check(html: string, selected = 0) {
  const result = analyze(html, selected, parseHtml);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('toMarkdown', () => {
  it('reports the verdict, every top-level trace step and every check', () => {
    const model = check(DEFAULT_HTML);
    const md = toMarkdown(model, 'https://lab.suprabhat-dev.com/accessible-name/?s=abc');
    expect(md.startsWith('## Accessible Name Wars report\n')).toBe(true);
    expect(md).toContain(`${model.verdict}.`);
    expect(md).toContain('Open this check: https://lab.suprabhat-dev.com/accessible-name/?s=abc');
    const trace = md.split('### Which source wins?')[1]?.split('###')[0] ?? '';
    expect(trace.split('\n').filter((line) => /^\| (?!Step|---)/.test(line))).toHaveLength(
      model.name.trace.length,
    );
    const checks = md.split('### Checks and fixes')[1] ?? '';
    expect(checks.split('\n').filter((line) => line.startsWith('- **'))).toHaveLength(model.checks.length);
  });

  it('keeps hostile text out of the table structure and cuts long elements', () => {
    const md = toMarkdown(check(`<button aria-label="a | b \`c\`">${'x'.repeat(400)}</button>`), null);
    for (const line of md.split('\n').filter((row) => /^\| (?!Step|---)/.test(row))) {
      expect(line.split(/(?<!\\)\|/).length - 2).toBe(4);
    }
    expect(md).toMatch(/- Element: `+<button[^\n]*…/);
    expect(md).toContain('too long for a share link');
  });
});
