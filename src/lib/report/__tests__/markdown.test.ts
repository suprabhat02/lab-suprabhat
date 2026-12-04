import { describe, expect, it } from 'vitest';
import { cell, cellCode, code, fence, table } from '../markdown';

describe('cell', () => {
  it('keeps a table cell on one line and escapes pipes and backslashes', () => {
    expect(cell(' a | b\nc\r\nd \\ ')).toBe('a \\| b c d \\\\');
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
