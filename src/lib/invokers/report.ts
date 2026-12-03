import type { Analysis } from './checks';
import { EFFECT_LABELS } from './views';
import { cell, cellCode, code, table } from '../report/markdown';

/**
 * The same analysis as the on-page report, as Markdown for an issue or pull request. `link` is the
 * share link when the markup fits in one; without it the report says how to reproduce instead.
 */
export function toMarkdown(model: Analysis, link: string | null): string {
  const labels = new Map(model.targets.map((target) => [target.key, target.label]));
  const parts = ['## Popover Wiring Map report', '', cell(model.verdict), ''];
  parts.push(
    link
      ? `Open this map: ${link}`
      : 'The markup is too long for a share link; paste it into https://lab.suprabhat-dev.com/popover-wiring/ to reproduce.',
    '',
    '### Wiring map',
    '',
  );
  parts.push(
    model.rows.length
      ? table(
          ['#', 'Invoker', 'Method', 'Target', 'Effect', 'Status'],
          model.rows.map((row, i) => [
            String(i + 1),
            `${cell(row.name || '(no name)')} ${cellCode(row.source)}`,
            cellCode(row.method) + (row.action ? ` ${cell(row.action)}` : ''),
            row.target ? cellCode(`#${row.target}`) : 'Not specified',
            cell(EFFECT_LABELS[row.effect]),
            cell(row.status),
          ]),
        )
      : 'No declarative invoker attributes found in this fragment.',
    '',
    '### Findings and fixes',
    '',
  );
  parts.push(
    model.findings.length
      ? model.findings
          .map(
            (item) =>
              `- **${item.severity}:** ${cell(item.message)} ${code(item.code)}\n  Fix: ${cell(item.fix)} ([rule](${item.source}))`,
          )
          .join('\n')
      : 'No wiring issues found in this markup.',
    '',
    '### Stacking and dismissal',
    '',
  );
  parts.push(
    model.targets.length
      ? model.targets
          .map((target) => {
            const parent =
              target.parent !== null && labels.has(target.parent)
                ? `Inside ${cell(labels.get(target.parent) ?? '')}.`
                : 'No enclosing target in this tree.';
            return `- **${cell(target.label)}** (${cell(target.mode)}). ${parent} ${cell(target.dismiss)}`;
          })
          .join('\n')
      : 'No popovers or dialogs found.',
    '',
    'Checked from markup only, without rendering it. Test in real browsers and assistive technology too.',
  );
  return parts.join('\n') + '\n';
}
