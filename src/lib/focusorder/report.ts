import type { Analysis } from './model';
import { ISSUE_LABELS, SKIP_REASONS, UNDERSTANDING } from './views';
import { cell, cellCode, code, table } from '../report/markdown';

/**
 * The focus order analysis as Markdown for an issue or pull request. `link` is the share link when
 * the markup fits in one; without it the report says how to reproduce instead.
 */
export function toMarkdown(model: Analysis, link: string | null): string {
  const parts = ['## Focus Order Trace report', '', cell(model.verdict), ''];
  parts.push(
    link
      ? `Open this trace: ${link}`
      : 'The markup is too long for a share link; paste it into https://lab.suprabhat-dev.com/focus-order/ to reproduce.',
    '',
  );
  if (model.cssUnknown) {
    parts.push(
      'Note: the markup uses classes or a style element. Styling this trace can’t see may hide or reorder stops.',
      '',
    );
  }
  parts.push('### Tab order', '');
  parts.push(
    model.stops.length
      ? table(
          ['#', 'Element', 'Announced as', 'Issues'],
          model.stops.map((stop) => [
            String(stop.position),
            cellCode(stop.source),
            stop.name ? `${cell(stop.role)} “${cell(stop.name)}”` : `${cell(stop.role)}, no accessible name`,
            stop.issues.length ? stop.issues.map((issue) => cell(ISSUE_LABELS[issue])).join(', ') : 'None',
          ]),
        )
      : 'No Tab stops in this markup.',
    '',
  );
  if (model.skipped.length) {
    parts.push(
      '### Focusable but skipped by Tab',
      '',
      model.skipped
        .map((item) => {
          const instead = item.instead ? ` Tab reaches ${code(item.instead)} instead.` : '';
          return `- ${code(item.source)}: ${cell(SKIP_REASONS[item.reason])}${instead}`;
        })
        .join('\n'),
      '',
    );
  }
  parts.push('### Checks and fixes', '');
  parts.push(
    model.checks.length
      ? model.checks
          .map((check) => {
            const where = check.elements.length
              ? ` On ${check.elements.map((el) => code(el)).join(', ')}.`
              : '';
            const manual = check.manual ? ' (confirm on the rendered page)' : '';
            return (
              `- **${cell(ISSUE_LABELS[check.code])}**${manual}: ${cell(check.message)}${where}\n` +
              `  Fix: ${cell(check.fix)} ([WCAG ${check.wcag}](https://www.w3.org/WAI/WCAG22/Understanding/${UNDERSTANDING[check.wcag]}.html))`
            );
          })
          .join('\n')
      : 'No focus order issues found in this markup.',
    '',
    'Checked from markup only, without rendering it. Test with a keyboard and assistive technology too.',
  );
  return parts.join('\n') + '\n';
}
