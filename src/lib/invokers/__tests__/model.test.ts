import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_HTML } from '../model';
import { decodeState, encodeState, validateMarkup } from '../share';
import * as focusShare from '../../focusorder/share';

function map(html: string) {
  const result = analyze(html);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const panel = '<section id="p" popover></section>';
const button = (attrs: string, name = 'Go') => `<button ${attrs}>${name}</button>`;
const codes = (html: string) => map(html).findings.map((item) => item.code);

describe('IDs and tree scopes', () => {
  it('uses the exact ID, resolves entities, and retains the original opening tag', () => {
    const source = `<BUTTON id='go' POPOVERTARGET=" p&amp;P ">`;
    const html = source + 'Look</BUTTON><div id=" p&amp;P " popover></div>';
    expect(map(html).rows[0]).toMatchObject({
      source,
      invokerId: 'go',
      name: 'Look',
      target: ' p&P ',
      effect: 'toggle-popover',
    });
    for (const id of ['P', ' p', 'p ', '']) {
      expect(codes(button(`popovertarget="${id}"`) + panel)).toContain('missing-target');
    }
  });
  it('chooses the first match in tree order, not the first eligible match', () => {
    const result = map('<i id=p>First</i>' + panel + button('popovertarget=p'));
    expect(result.rows[0]?.effect).toBe('none');
    expect(result.findings.find((f) => f.code === 'duplicate-id')?.message).toContain('<i id=p>');
    expect(result.findings.map((f) => f.code)).toContain('not-popover');
  });
  it('isolates inert templates in both directions and never lets them shadow a live ID', () => {
    const result = map(
      `<template>${panel}${button('popovertarget=outside')}</template>` +
        button('popovertarget=p') +
        '<div id=outside popover></div>',
    );
    expect(result.rows.map((r) => r.effect)).toEqual(['none', 'none']);
    expect(result.findings.map((f) => f.code)).toEqual(
      expect.arrayContaining(['inert-invoker', 'different-scope', 'template-target']),
    );
    const both = map('<template><b id=p>Inert</b></template>' + panel + button('popovertarget=p'));
    expect(both.rows[0]?.effect).toBe('toggle-popover');
    expect(both.findings).toEqual([]);
  });
  it('indexes document and sibling shadow trees separately, including local name references', () => {
    const shadow = (html: string) => `<section><template shadowrootmode=closed>${html}</template></section>`;
    const target = '<i id=name>Shadow</i>' + panel;
    const result = map(
      '<i id=name>Document</i><b id=outside popover></b>' +
        button('popovertarget=p') +
        shadow(
          target + button('id=a popovertarget=p aria-labelledby=name') + button('popovertarget=outside'),
        ) +
        shadow(target + button('id=b popovertarget=p aria-labelledby=name')),
    );
    const [light, a, misses, b] = result.rows;
    expect([light?.targetKey, misses?.targetKey]).toEqual([null, null]);
    expect(a).toMatchObject({ effect: 'toggle-popover', name: 'Shadow' });
    expect(b).toMatchObject({ effect: 'toggle-popover', name: 'Shadow' });
    expect(a?.targetKey).not.toBe(b?.targetKey);
    expect(result.findings.filter((f) => f.code === 'different-scope')).toHaveLength(2);
    expect(result.findings.some((f) => f.code === 'duplicate-id')).toBe(false);
  });
  it('does not consume an ordinary template on a disallowed or already-used shadow host', () => {
    const shadow = `<template shadowrootmode=open>${panel}${button('popovertarget=p')}</template>`;
    const result = map(`<button>${shadow}</button><div>${shadow}${shadow}</div>`);
    expect(result.rows.map((r) => r.effect)).toEqual(['none', 'toggle-popover', 'none']);
  });
});

describe('effective activation', () => {
  it('validates unpaired attributes without inventing target IDs or suppressing a real fallback', () => {
    const result = map(
      '<i popovertargetaction=hide></i><div command=--custom></div>' +
        panel +
        button('command=typo popovertarget=p'),
    );
    expect(result.rows.map((r) => r.effect)).toEqual(['toggle-popover']);
    expect(result.findings.map((f) => f.code)).toEqual([
      'invalid-invoker',
      'invalid-invoker',
      'invalid-command',
    ]);
  });
  it('uses native button types, explicit form owners and disabled fieldset/legend exceptions', () => {
    const pop = 'popovertarget=p';
    const result = map(
      panel +
        `<form id=f>${button(pop)}${button(`type=button ${pop}`)}${button(`form=missing ${pop}`)}` +
        button('commandfor=p command=show-popover') +
        '</form><input type=reset form=f popovertarget=p>' +
        `<fieldset disabled><legend>${button(pop)}</legend><legend>${button(pop)}</legend></fieldset>` +
        `<section inert>${button(pop)}</section>` +
        button('disabled popovertarget=p'),
    );
    expect(result.rows.map((r) => r.effect)).toEqual([
      'none',
      'toggle-popover',
      'toggle-popover',
      'none',
      'none',
      'toggle-popover',
      'none',
      'none',
      'none',
    ]);
    expect(result.findings.map((f) => f.code)).toEqual(
      expect.arrayContaining(['form-action', 'disabled-invoker', 'inert-invoker']),
    );
  });
  it('accepts eligible input states but commands remain button-only; roles cannot grant behavior', () => {
    const html = ['submit', 'reset', 'image', 'button', 'text', 'hidden']
      .map((type) => `<input type=${type} popovertarget=p value=Go>`)
      .join('');
    const result = map(
      panel +
        html +
        '<div role=button popovertarget=p>Go</div><input type=button commandfor=p command=toggle-popover>',
    );
    expect(result.rows.map((r) => r.effect)).toEqual([
      'toggle-popover',
      'toggle-popover',
      'toggle-popover',
      'toggle-popover',
      'none',
      'none',
      'none',
      'none',
    ]);
    expect(result.findings.filter((f) => f.code === 'invalid-invoker')).toHaveLength(4);
  });
  it('makes exactly one effective click row: unresolved commandfor falls back, unknown commands never do', () => {
    const result = map(
      panel +
        '<dialog id=d></dialog>' +
        button('popovertarget=p commandfor=d command=SHOW-MODAL') +
        button('popovertarget=p commandfor=x command=show-modal') +
        button('popovertarget=p commandfor=d') +
        button('popovertarget=p commandfor=d command=oops') +
        button('popovertarget=p command=--no-target'),
    );
    expect(result.rows.map((r) => [r.method, r.target, r.effect])).toEqual([
      ['commandfor', 'd', 'show-modal'],
      ['popovertarget', 'p', 'toggle-popover'],
      ['commandfor', 'd', 'none'],
      ['commandfor', 'd', 'none'],
      ['popovertarget', 'p', 'toggle-popover'],
    ]);
    expect(result.findings.map((f) => f.code)).toEqual(
      expect.arrayContaining(['both-targets', 'missing-target', 'missing-command', 'invalid-command']),
    );
  });
  it('dispatches custom commands verbatim; popover built-ins can dispatch on plain HTML but not SVG', () => {
    const result = map(
      '<i id=x></i><svg id=s></svg>' +
        button('commandfor=s command=--MyCmd') +
        button('commandfor=x command=hide-popover') +
        button('commandfor=s command=show-popover') +
        button('commandfor=x command=close'),
    );
    expect(result.rows.map((r) => r.effect)).toEqual(['event', 'event', 'none', 'none']);
    expect(result.rows[0]?.action).toBe('--MyCmd');
    expect(result.findings.filter((f) => f.code === 'command-target')).toHaveLength(3);
  });
  it('keeps click and experimental interest separate; plain interest targets are not an error', () => {
    const result = map(
      panel +
        '<i id=x></i>' +
        button('id=a popovertarget=p interestfor=x') +
        '<a href="#" interestfor=p>Preview</a><svg><a href="#" interestfor=x aria-label="More"/></svg>',
    );
    expect(result.rows.map((r) => r.effect)).toEqual(['toggle-popover', 'event', 'show-popover', 'event']);
    expect(result.rows[1]?.status).toContain('does not define this');
    expect(result.findings).toEqual([]);
  });
});

describe('state, dismissal and accessible semantics', () => {
  it('nests three targets by containment and reports effective popover modes', () => {
    const result = map(
      '<div popover id=a><div id=b popover=HINT><div id=c popover=typo></div></div></div>' +
        button('popovertarget=a popovertargetaction=oops'),
    );
    const [a, b, c] = result.targets;
    expect(result.rows[0]?.effect).toBe('toggle-popover');
    expect(a).toMatchObject({ mode: 'auto', parent: null });
    expect(b).toMatchObject({ mode: 'hint', parent: a?.key });
    expect(c).toMatchObject({ mode: 'manual', parent: b?.key });
    expect(c?.dismiss).toMatch(/no light dismiss/i);
    expect(result.findings.filter((f) => f.code === 'no-opener')).toHaveLength(2);
    expect(result.findings.find((f) => f.code === 'invalid-popover')?.message).toMatch(/manual/);
  });
  it('resolves dialog actions and closedby including Auto; an already-open dialog needs no opener', () => {
    const result = map(
      '<dialog id=d closedby=none></dialog><dialog id=x open closedby=typo></dialog>' +
        ['SHOW-MODAL', 'close', 'request-close']
          .map((action) => button(`commandfor=d command=${action}`))
          .join(''),
    );
    expect(result.rows.map((r) => r.effect)).toEqual(['show-modal', 'close', 'request-close']);
    expect(result.targets[0]?.dismiss).toMatch(/neither outside clicks/i);
    expect(result.targets[1]?.dismiss).toMatch(/non-modal/);
    expect(result.findings.map((f) => f.code)).toEqual(['invalid-closedby']);
  });
  it('takes names from native labels in tree order and reports empty names independently of success', () => {
    const result = map(
      panel +
        '<label for=a>First</label><label>Second' +
        button('id=a popovertarget=p', '') +
        '</label>' +
        button('id=b popovertarget=p', '') +
        '<input type=image alt=Search popovertarget=p>',
    );
    expect(result.rows.map((r) => [r.name, r.effect])).toEqual([
      ['First Second', 'toggle-popover'],
      ['', 'toggle-popover'],
      ['Search', 'toggle-popover'],
    ]);
    expect(result.findings.map((f) => f.code)).toEqual(['missing-name']);
  });
  it('qualifies HTML-AAM details exceptions, without calling controls or haspopup redundant', () => {
    const result = map(
      button('aria-expanded=false popovertarget=p') +
        '<div popover id=p>' +
        button('popovertarget=p aria-expanded=false popovertargetaction=hide') +
        '</div>' +
        button('commandfor=p command=hide-popover aria-controls=p aria-haspopup=dialog'),
    );
    expect(result.findings.map((f) => f.code)).toEqual(['static-expanded']);
    expect(result.rows[0]?.accessibility).toMatch(/immediate accessibility sibling/);
    expect(result.rows[1]?.accessibility).toMatch(
      /accessibility ancestor.*hide action has no implicit aria-details/i,
    );
    expect(result.rows[2]?.accessibility).toMatch(/normally points to the popover/);
  });
});

describe('bounds and share contract', () => {
  it('returns typed errors for blank and oversized UTF-8 input', () => {
    expect(analyze(' \n ')).toMatchObject({ ok: false });
    expect(analyze('é'.repeat(2049))).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('4 KB') },
    });
  });
  it('rejects 10,000 invokers, bounds below-cap depth and terminates cyclic names in under 500 ms', () => {
    const many = button('popovertarget=p').repeat(10_000);
    const deep = '<b>'.repeat(280) + button('popovertarget=p') + '</b>'.repeat(280);
    const cycle =
      panel +
      button('id=a aria-labelledby=b popovertarget=p', '') +
      button('id=b aria-labelledby=a popovertarget=p', '');
    expect(validateMarkup(deep).ok).toBe(true);
    const start = performance.now();
    expect(analyze(many)).toMatchObject({ ok: false });
    expect(analyze(deep)).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('nesting') },
    });
    expect(map(cycle).rows).toHaveLength(2);
    expect(performance.now() - start).toBeLessThan(500);
  });
  it('bounds total repeated name traversal even for valid shallow markup', () => {
    const shared = '<span id=l>' + '<b>x</b>'.repeat(60) + '</span>';
    const html = shared + panel + button('aria-labelledby=l popovertarget=p').repeat(60);
    expect(validateMarkup(html).ok).toBe(true);
    expect(analyze(html)).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('traversal limit') },
    });
  });
  it('shares the Focus Order codec and demonstrates every enabled finding with a cited rule', () => {
    const result = map(DEFAULT_HTML);
    expect(new Set(result.findings.map((f) => f.code))).toEqual(
      new Set([
        'missing-target',
        'duplicate-id',
        'template-target',
        'different-scope',
        'invalid-invoker',
        'missing-command',
        'invalid-command',
        'command-target',
        'not-popover',
        'both-targets',
        'form-action',
        'disabled-invoker',
        'inert-invoker',
        'missing-name',
        'static-expanded',
        'no-opener',
        'invalid-popover',
        'invalid-closedby',
      ]),
    );
    for (const f of result.findings) expect(new URL(f.source).protocol).toBe('https:');
    expect(encodeState).toBe(focusShare.encodeState);
    const shared = encodeState({ v: 1, html: DEFAULT_HTML });
    if (!shared.ok) throw new Error(shared.error.message);
    expect(decodeState(shared.value)).toEqual({ ok: true, value: { v: 1, html: DEFAULT_HTML } });
    expect(decodeState('A'.repeat(33_000)).ok).toBe(false);
  });
});
