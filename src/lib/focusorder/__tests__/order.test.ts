import { describe, expect, test } from 'vitest';
import { parseHtml } from '../../accname/adapters/parse5';
import { attr } from '../../accname/tree';
import type { AccNode } from '../../accname/types';
import { checkFocusOrder } from '../checks';
import { analyze, DEFAULT_HTML } from '../model';
import { computeFocusOrder, parseTabindex } from '../order';
import { decodeState, encodeState, SHARE_VERSION } from '../share';

const label = (node: AccNode): string => attr(node, 'id') ?? node.tag;
const order = (html: string) => computeFocusOrder(parseHtml(html));
const stops = (html: string) => order(html).stops.map((stop) => label(stop.node));
const skipped = (html: string) => order(html).skipped.map((item) => `${label(item.node)}:${item.reason}`);

describe('tabindex parsing (HTML rules for parsing integers)', () => {
  test.each([
    ['0', 0],
    ['3', 3],
    [' 3', 3],
    ['+1', 1],
    ['-1', -1],
    ['1.5', 1],
    ['2px', 2],
    ['', null],
    ['abc', null],
    ['- 1', null],
    [undefined, null],
  ])('%j → %j', (value, expected) => {
    expect(parseTabindex(value)).toBe(expected);
  });
});

describe('what is a Tab stop', () => {
  test('native controls, links with href and tabindex elements', () => {
    expect(
      stops(`<a id="no-href">x</a><a id="link" href="/">x</a><button id="b">x</button>
        <input id="t"><input id="h" type="hidden"><select id="s"></select><textarea id="ta"></textarea>
        <div id="d"></div><div id="d0" tabindex="0"></div><span id="ce" contenteditable></span>
        <span id="cef" contenteditable="false"></span><iframe id="f"></iframe>
        <video id="v"></video><video id="vc" controls></video>`),
    ).toEqual(['link', 'b', 't', 's', 'ta', 'd0', 'ce', 'f', 'vc']);
  });

  test('only the first summary of a details element', () => {
    expect(
      stops('<details open><summary id="one">a</summary><summary id="two">b</summary></details>'),
    ).toEqual(['one']);
  });

  test('positive tabindex first, ascending, ties in document order, then the rest', () => {
    expect(
      stops(`<a id="a" href="/">a</a><a id="b" href="/" tabindex="2">b</a><a id="c" href="/" tabindex="1">c</a>
        <a id="d" href="/" tabindex="2">d</a><a id="e" href="/" tabindex="0">e</a>`),
    ).toEqual(['c', 'b', 'd', 'a', 'e']);
  });

  test('tabindex="-1" is focusable by script only', () => {
    expect(stops('<button id="x" tabindex="-1">x</button>')).toEqual([]);
    expect(skipped('<button id="x" tabindex="-1">x</button>')).toEqual(['x:negative-tabindex']);
  });

  test('an invalid tabindex is ignored', () => {
    const result = order('<div id="d" tabindex="abc">x</div><button id="b" tabindex="x">b</button>');
    expect(result.stops.map((stop) => label(stop.node))).toEqual(['b']);
    expect(result.invalidTabindex.map(label)).toEqual(['d', 'b']);
  });
});

describe('what is skipped', () => {
  test('disabled controls, and controls in a disabled fieldset outside its first legend', () => {
    expect(
      skipped(`<button id="off" disabled>x</button>
        <fieldset disabled><legend><button id="in-legend">x</button></legend><input id="in-set">
        <legend><button id="second-legend">x</button></legend></fieldset>`),
    ).toEqual(['off:disabled', 'in-set:disabled', 'second-legend:disabled']);
    expect(stops('<fieldset disabled><legend><button id="in-legend">x</button></legend></fieldset>')).toEqual(
      ['in-legend'],
    );
  });

  test('aria-disabled stays in the order', () => {
    expect(stops('<button id="b" aria-disabled="true">x</button>')).toEqual(['b']);
  });

  test('hidden, inline display:none, visibility:hidden and inert', () => {
    expect(
      skipped(`<div hidden><a id="h" href="/">x</a></div><a id="n" href="/" style="display: none">x</a>
        <p style="visibility:hidden"><button id="v">x</button></p><div inert><button id="i">x</button></div>`),
    ).toEqual(['h:hidden', 'n:hidden', 'v:hidden', 'i:inert']);
  });

  test('aria-hidden does not remove focus', () => {
    expect(stops('<div aria-hidden="true"><a id="a" href="/">x</a></div>')).toEqual(['a']);
  });

  test('a closed details keeps only its summary; a closed dialog keeps nothing', () => {
    expect(stops('<details><summary id="s">s</summary><a id="in" href="/">x</a></details>')).toEqual(['s']);
    expect(skipped('<details><summary>s</summary><a id="in" href="/">x</a></details>')).toEqual([
      'in:closed-details',
    ]);
    expect(
      stops('<dialog><button id="d">x</button></dialog><dialog open><button id="o">x</button></dialog>'),
    ).toEqual(['o']);
  });
});

describe('radio groups', () => {
  test('one stop per group: the checked radio, else the first', () => {
    expect(
      stops(`<input type="radio" name="a" id="a1"><input type="radio" name="a" id="a2" checked>
        <input type="radio" name="b" id="b1"><input type="radio" name="b" id="b2">
        <input type="radio" id="solo1"><input type="radio" id="solo2">`),
    ).toEqual(['a2', 'b1', 'solo1', 'solo2']);
  });

  test('the same name in different forms is two groups', () => {
    expect(
      stops(
        `<form><input type="radio" name="x" id="f1"></form><form><input type="radio" name="x" id="f2"></form>`,
      ),
    ).toEqual(['f1', 'f2']);
  });

  test('the skipped radios say which radio takes the stop', () => {
    const result = order(
      '<input type="radio" name="a" id="a1"><input type="radio" name="a" id="a2" checked>',
    );
    expect(
      result.skipped.map((item) => [label(item.node), item.reason, item.instead && label(item.instead)]),
    ).toEqual([['a1', 'radio-group', 'a2']]);
  });
});

describe('checks', () => {
  const codes = (html: string) => checkFocusOrder(order(html)).map((check) => check.code);

  test('a clean page has no findings', () => {
    expect(
      codes(
        '<a href="#main">Skip</a><nav><a href="/">Home</a></nav><main id="main"><button>Go</button></main>',
      ),
    ).toEqual([]);
  });

  test.each([
    ['<a href="/" tabindex="3">x</a>', 'positive-tabindex'],
    ['<div tabindex="0">Menu</div>', 'no-role'],
    ['<button><svg aria-hidden="true"></svg></button>', 'no-name'],
    ['<div aria-hidden="true"><a href="/">x</a></div>', 'hidden-from-readers'],
    ['<a href="/"><button>x</button></a>', 'nested-interactive'],
    ['<a href="/" tabindex="-1">x</a>', 'removed-from-order'],
    ['<div tabindex="no">x</div>', 'invalid-tabindex'],
    [
      '<div style="display:flex;flex-direction:row-reverse"><a href="/">a</a><a href="/">b</a></div>',
      'visual-order',
    ],
  ])('%s → %s', (html, code) => {
    expect(codes(html)).toContain(code);
  });

  test('a scrollable region with a role and name is a fine Tab stop', () => {
    expect(codes('<div role="region" aria-label="Results" tabindex="0">…</div>')).toEqual([]);
  });

  test('the default example shows each common mistake', () => {
    expect(codes(DEFAULT_HTML).sort()).toEqual(
      ['hidden-from-readers', 'no-name', 'no-role', 'positive-tabindex', 'removed-from-order'].sort(),
    );
  });
});

describe('analysis', () => {
  test('the default example: Docs jumps ahead of the skip link', () => {
    const result = analyze(DEFAULT_HTML, parseHtml);
    if (!result.ok) throw new Error(result.error.message);
    const { stops: list, verdict, skipped: rest } = result.value;
    expect(list.map((stop) => stop.name || `(${stop.role})`)).toEqual([
      'Docs',
      'Skip to content',
      'Home',
      '(generic)',
      'Search the docs',
      '(button)',
      // Inside aria-hidden, so its accessible name is empty: that is the problem it reports.
      '(link)',
    ]);
    expect(list[0]?.jumped).toBe(2);
    expect(verdict).toBe('7 Tab stops; 1 jumps ahead because of a positive tabindex');
    expect(rest.map((item) => item.reason)).toEqual(['negative-tabindex']);
    // Issues attach to the right element even when two share a tag and have no id.
    expect(list.find((stop) => stop.name === 'Search the docs')?.issues).toEqual([]);
    expect(list[5]?.issues).toEqual(['no-name']);
    expect(list[6]?.issues).toEqual(['hidden-from-readers']);
  });

  test('empty, too large and nothing focusable', () => {
    expect(analyze('   ', parseHtml).ok).toBe(false);
    expect(analyze('x'.repeat(4097), parseHtml).ok).toBe(false);
    const none = analyze('<p>Just text</p>', parseHtml);
    expect(none.ok && none.value.verdict).toBe('Nothing here can be reached with the Tab key');
  });
});

describe('share links', () => {
  test('round trip', () => {
    const encoded = encodeState({ v: SHARE_VERSION, html: '<button>é ✓</button>' });
    if (!encoded.ok) throw new Error(encoded.error.message);
    const decoded = decodeState(encoded.value);
    expect(decoded.ok && decoded.value.html).toBe('<button>é ✓</button>');
  });

  test.each(['', '!!!', 'e30', 'x'.repeat(40000)])('rejects %j', (value) => {
    expect(decodeState(value).ok).toBe(false);
  });
});
