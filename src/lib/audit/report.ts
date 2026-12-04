import { compareEntries } from './metrics';
import { ISSUE_NAMES } from './issues';
import type { Audit } from './model';
import type { IssueCode } from './types';
import { triple } from './views';
import { cell, cellCode, code, table } from '../report/markdown';

/** The heaviest selectors listed in the report; the share link has the full table. */
const TOP = 10;
/** Findings per group in the report; counts still include the rest. */
const PER_GROUP = 20;

/**
 * The stylesheet audit as Markdown for an issue or pull request. `link` is the share link when the
 * CSS fits in one; without it the report says how to reproduce instead.
 */
export function toMarkdown(model: Audit, link: string | null): string {
  const m = model.metrics;
  const parts = [
    '## Stylesheet Audit report',
    '',
    link
      ? `Open this audit: ${link}`
      : 'The CSS is too long for a share link; paste it into https://lab.suprabhat-dev.com/stylesheet-audit/ to reproduce.',
    '',
    '### The stylesheet in numbers',
    '',
    table(
      ['Measure', 'Value'],
      [
        ['Selectors', String(m.selectors)],
        ['Rules / declaration runs', String(m.rules)],
        ['!important declarations', String(m.important)],
        ['Selectors with ID weight', String(m.ids)],
        ['Maximum specificity', triple(m.maximum?.specificity ?? null)],
        ['Median specificity', triple(m.median)],
      ],
    ),
    '',
  ];
  if (model.truncated) {
    parts.push('Note: more than 5,000 selectors; this report describes the first 5,000.', '');
  }
  for (const note of model.notes) parts.push(`Note: ${cell(note)}`, '');

  const heaviest = [...model.entries].sort((a, b) => compareEntries(b, a)).slice(0, TOP);
  if (heaviest.length) {
    parts.push(
      `### Highest specificity (top ${heaviest.length})`,
      '',
      table(
        ['Selector', 'Specificity', 'Line', 'Layer'],
        heaviest.map((entry) => [
          cellCode(entry.selector),
          triple(entry.specificity),
          String(entry.line),
          entry.layer === null ? 'unlayered' : cellCode(entry.layer),
        ]),
      ),
      '',
    );
  }

  parts.push('### Findings and fixes', '');
  const codes = (Object.keys(ISSUE_NAMES) as IssueCode[]).filter((key) => model.issues.counts[key] > 0);
  if (!codes.length) parts.push('No findings in this stylesheet.', '');
  for (const key of codes) {
    const findings = model.issues.findings.filter((finding) => finding.code === key);
    parts.push(`#### ${ISSUE_NAMES[key]}: ${model.issues.counts[key]}`, '');
    parts.push(
      findings
        .slice(0, PER_GROUP)
        .map(
          (finding) =>
            `- Line ${finding.line}: ${cell(finding.message)}\n  Fix: ${cell(finding.fix)} Example: ${code(finding.snippet)}`,
        )
        .join('\n'),
    );
    const rest = model.issues.counts[key] - Math.min(findings.length, PER_GROUP);
    if (rest > 0) parts.push(`- …and ${rest} more.`);
    parts.push('');
  }

  if (model.layers.length) {
    parts.push(
      '### Layers, in order',
      '',
      model.layers
        .map(
          (layer, i) =>
            `${i + 1}. ${code(layer)}: ${model.entries.filter((entry) => entry.layer === layer).length} entries`,
        )
        .join('\n'),
      '',
      `Unlayered: ${model.entries.filter((entry) => entry.layer === null).length} entries.`,
      '',
    );
  }
  parts.push('Review signals, not a grade. Conditions are recorded, not evaluated.');
  return parts.join('\n') + '\n';
}
