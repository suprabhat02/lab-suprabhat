import type { SpecificityResult } from '../cascade/types';
import { formatSpecificity } from '../cascade/specificity';
import type { ContenderModel, DuelModel } from './model';
import { COLUMN_LABELS, DEFAULT_NOTE, KIND_LABEL, partText } from './views';
import { cell, cellCode, code, fence, table } from '../report/markdown';

/**
 * One selector's breakdown as Markdown: a part-by-part table that ends in the total, then any
 * warnings. Shared by Selector Playground and Specificity Wars, so both explain a selector the
 * same way.
 */
export function selectorBreakdown(result: SpecificityResult): string {
  const rows = result.parts.map((part) => [
    cellCode(partText(part)),
    cell(KIND_LABEL[part.kind]),
    ...part.contributes.map(String),
    cell(part.note ?? DEFAULT_NOTE[part.kind] ?? ''),
  ]);
  rows.push(['**Total**', '', ...result.value.map((n) => `**${n}**`), code(formatSpecificity(result.value))]);
  const lines = [table(['Part', 'Kind', ...COLUMN_LABELS, 'Why'], rows)];
  for (const warning of result.warnings) lines.push('', `Note: ${cell(warning)}`);
  return lines.join('\n');
}

/**
 * Selector Playground as Markdown. The playground never puts input in a URL, so the report has no
 * share link: the selector itself is in the report.
 */
export function playgroundReport(contender: ContenderModel): string {
  const parts = ['## Selector Playground report', ''];
  if (!contender.parsed.ok) {
    parts.push(`${code(contender.input)} does not parse: ${cell(contender.parsed.error.message)}`);
    return parts.join('\n') + '\n';
  }
  const results = contender.parsed.value;
  if (results.length > 1) {
    parts.push(
      `A selector list of ${results.length}. Each selector has its own specificity; the rule as a whole is not one score.`,
      '',
      table(
        ['Selector', 'Specificity'],
        results.map((result) => [cellCode(result.selector), code(formatSpecificity(result.value))]),
      ),
      '',
    );
  }
  for (const result of results) {
    parts.push(
      `### ${code(result.selector)} scores ${code(formatSpecificity(result.value))}`,
      '',
      selectorBreakdown(result),
      '',
    );
  }
  parts.push('Specificity is (IDs, classes, types), compared column by column from the left.');
  return parts.join('\n') + '\n';
}

/**
 * The Specificity Wars duel as Markdown: who wins and why, each selector's score, how to make the
 * chosen selector win, and every breakdown. Nesting and cascade stay behind the share link, which
 * holds the whole state.
 */
export function duelReport(duel: DuelModel, link: string | null): string {
  const comparison = duel.comparison;
  const verdict = comparison
    ? comparison.reason
    : duel.contenders.length < 2
      ? 'Add another selector to compare.'
      : `Fix selector ${duel.contenders.findIndex((c) => !c.parsed.ok) + 1} to see who wins.`;
  const parts = ['## CSS Specificity Wars report', '', cell(verdict), ''];
  parts.push(
    link
      ? `Open this comparison, with its nesting and cascade panels: ${link}`
      : 'The input is too long for a share link; paste the selectors into https://lab.suprabhat-dev.com/specificity/ to reproduce.',
    '',
    '### Selectors',
    '',
    table(
      ['#', 'Selector', 'Specificity', 'Result'],
      duel.contenders.map((contender, i) => [
        String(i + 1),
        cellCode(contender.input),
        contender.best ? code(formatSpecificity(contender.best.value)) : 'Invalid',
        !contender.parsed.ok
          ? cell(contender.parsed.error.message)
          : !comparison
            ? '–'
            : comparison.effectiveWinner === i
              ? comparison.winner === 'tie'
                ? 'Wins (tie, written later)'
                : 'Wins'
              : 'Loses',
      ]),
    ),
    '',
  );
  if (comparison && duel.targetIndex !== null && duel.suggestions.length) {
    parts.push(`### How to make selector ${duel.targetIndex + 1} win`, '');
    for (const suggestion of duel.suggestions) {
      parts.push(`#### ${cell(suggestion.title)}`, '', cell(suggestion.detail), '');
      if (suggestion.code) parts.push(fence(suggestion.code, 'css'), '');
      if (suggestion.warning) parts.push(`Note: ${cell(suggestion.warning)}`, '');
    }
  }
  parts.push('### Breakdowns', '');
  duel.contenders.forEach((contender, i) => {
    if (!contender.parsed.ok) return;
    for (const result of contender.parsed.value) {
      parts.push(
        `#### Selector ${i + 1}: ${code(result.selector)} scores ${code(formatSpecificity(result.value))}`,
        '',
        selectorBreakdown(result),
        '',
      );
    }
  });
  parts.push('Specificity only decides between declarations of the same origin, importance and layer.');
  return parts.join('\n') + '\n';
}
