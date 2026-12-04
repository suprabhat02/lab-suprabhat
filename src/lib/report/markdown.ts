// Pure helpers for the "Copy report" Markdown. Reports quote pasted markup, so every value is
// escaped: a pipe or newline in a name must not break a table, and a backtick must not end a code
// span early.

/** One line of plain text, safe inside a Markdown table cell or list item. */
export function cell(text: string): string {
  return text
    .replace(/\r\n?|\n/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .trim();
}

/** Inline code that can hold any text, backticks included (CommonMark code spans). */
export function code(text: string): string {
  const line = text.replace(/\r\n?|\n/g, ' ');
  const longest = Math.max(0, ...[...line.matchAll(/`+/g)].map((run) => run[0].length));
  const fence = '`'.repeat(longest + 1);
  const pad = line.startsWith('`') || line.endsWith('`') || line.startsWith(' ') ? ' ' : '';
  return `${fence}${pad}${line}${pad}${fence}`;
}

/**
 * Inline code safe inside a table cell. GFM splits cells before parsing code spans, and treats only
 * a backslash right before a pipe as an escape, which it removes. Backslashes are deliberately not
 * escaped: inside a code span they are literal, so doubling them would print two. Each pipe gets
 * one backslash, so `a\|b` in the input reads `a\|b` again once rendered.
 */
export function cellCode(text: string): string {
  return code(text).split('|').join('\\|');
}

/** A GitHub-flavoured Markdown table. Values are used as given, so escape them with cell/cellCode. */
export function table(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (values: readonly string[]) => `| ${values.join(' | ')} |`;
  return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n');
}

/** A fenced code block that can hold any text: the fence is longer than any backtick run inside. */
export function fence(text: string, language = ''): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((run) => run[0].length));
  const marks = '`'.repeat(longest + 1);
  return `${marks}${language}\n${text.replace(/\r\n?/g, '\n')}\n${marks}`;
}
