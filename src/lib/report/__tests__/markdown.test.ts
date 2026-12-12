import { describe, expect, it } from 'vitest';
import { cell, cellCode, code, fence, table } from '../markdown';

describe('cell', () => {
  it('keeps a table cell on one line and escapes pipes and backslashes', () => {
    expect(cell(' a | b\nc\r\nd \\ ')).toBe('a \\| b c d \\\\');
  });

  it('escapes a backslash before the character after it, never twice', () => {
    // An input backslash before a pipe must stay a visible backslash, not escape the pipe.
    expect(cell('a\\|b')).toBe('a\\\\\\|b');
    expect(cell('\\*')).toBe('\\\\\\*');
    expect(cell('C:\\path\\')).toBe('C:\\\\path\\\\');
  });

  it('shows pasted Markdown, HTML and mentions as text', () => {
    expect(cell('Open <menu> & *Save*')).toBe('Open \\<menu\\> \\& \\*Save\\*');
    expect(cell('[x](javascript:y) `z` _w_ ~v~ $u$ @team')).toBe(
      '\\[x\\](javascript:y) \\`z\\` \\_w\\_ \\~v\\~ \\$u\\$ \\@team',
    );
  });

  it('escapes a block marker only at the start of the value', () => {
    expect(cell('# Title')).toBe('\\# Title');
    expect(cell('> quote')).toBe('\\> quote');
    expect(cell('- item - more')).toBe('\\- item - more');
    expect(cell('+ item')).toBe('\\+ item');
    expect(cell('2. step')).toBe('2\\. step');
    expect(cell('10) step')).toBe('10\\) step');
    expect(cell('1.5 rem')).toBe('1.5 rem');
    expect(cell('Line 3. Done')).toBe('Line 3. Done');
  });

  it('leaves ordinary text alone', () => {
    expect(cell('Opens the menu (popover), then closes it.')).toBe(
      'Opens the menu (popover), then closes it.',
    );
  });
});

describe('code', () => {
  it('wraps plain text in single backticks', () => {
    expect(code('<button>')).toBe('`<button>`');
  });

  it('uses a longer fence than any backtick run inside', () => {
    expect(code('a `b` c')).toBe('``a `b` c``');
    expect(code('x ``` y')).toBe('````x ``` y````');
  });

  it('pads text that starts or ends with a backtick or space', () => {
    expect(code('`edge')).toBe('`` `edge ``');
    expect(code(' lead')).toBe('`  lead `');
  });

  it('flattens newlines', () => {
    expect(code('a\nb')).toBe('`a b`');
  });
});

describe('cellCode and table', () => {
  it('escapes pipes inside code in a cell', () => {
    expect(cellCode('a|b')).toBe('`a\\|b`');
  });

  it('leaves backslashes literal, so an escaped pipe in the input survives GFM splitting', () => {
    // GFM drops one backslash before each pipe when it splits cells: a\\|b → a\|b on the page.
    expect(cellCode('a\\|b')).toBe('`a\\\\|b`');
    expect(cellCode('C:\\path')).toBe('`C:\\path`');
  });

  it('builds header, separator and rows', () => {
    expect(table(['A', 'B'], [['1', '2']])).toBe('| A | B |\n| --- | --- |\n| 1 | 2 |');
  });
});

describe('fence', () => {
  it('uses three backticks for plain code and more when the code has a run', () => {
    expect(fence('a { }', 'css')).toBe('```css\na { }\n```');
    expect(fence('x ```` y')).toBe('`````\nx ```` y\n`````');
  });
});
