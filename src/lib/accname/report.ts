import type { Analysis } from './model';
import { announcedAs, OUTCOMES, source, understandingUrl } from './views';
import { cell, cellCode, code, table } from '../report/markdown';

/** Long elements are cut in the report; the share link or the pasted markup has the whole thing. */
const MAX_SOURCE = 200;

/**
 * The accessible name analysis as Markdown for an issue or pull request. `link` is the share link
 * when the markup fits in one; without it the report says how to reproduce instead.
 */
export function toMarkdown(model: Analysis, link: string | null): string {
  const element = source(model.node);
  const shown = element.length > MAX_SOURCE ? `${element.slice(0, MAX_SOURCE)}…` : element;
  const parts = [
    '## Accessible Name Wars report',
    '',
    `${cell(model.verdict)}.`,
    '',
    `- Element: ${code(shown)}`,
    `- Role: ${code(model.role)}`,
    `- Roughly announced as: ${cell(announcedAs(model))}`,
    `- Description: ${model.description.value ? cell(model.description.value) : 'none'}`,
    '',
    link
      ? `Open this check: ${link}`
      : 'The markup is too long for a share link; paste it into https://lab.suprabhat-dev.com/accessible-name/ to reproduce.',
    '',
  ];
  if (model.cssUnknown) {
    parts.push(
      'Note: the markup uses classes or a style element. CSS hiding and generated content can’t be computed from markup.',
      '',
    );
  }
  parts.push(
    '### Which source wins?',
    '',
    table(
      ['Step', 'Source', 'Outcome', 'Why'],
      model.name.trace.map((step) => [
        cell(step.id),
        cellCode(step.source),
        cell(OUTCOMES[step.outcome]),
        cell(step.explanation),
      ]),
    ),
    '',
    '### Checks and fixes',
    '',
  );
  parts.push(
    model.checks.length
      ? model.checks
          .map((check) => {
            const url = understandingUrl(check.wcag);
            const rule = url ? ` ([WCAG ${check.wcag}](${url}))` : '';
            return `- **${cell(check.message)}**\n  Fix: ${cell(check.fix)}${rule}\n  Example: ${code(check.snippet)}`;
          })
          .join('\n')
      : 'No issues found by these markup checks. This is not a complete accessibility audit.',
    '',
    'Checked from markup only, without rendering it. Exact wording varies by browser and screen reader.',
  );
  return parts.join('\n') + '\n';
}
