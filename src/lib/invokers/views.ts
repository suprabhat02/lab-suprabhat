import { h, type VNode } from '../view/h';
import type { Analysis } from './model';

export const EFFECT_LABELS = {
  'show-popover': 'Show popover',
  'hide-popover': 'Hide popover',
  'toggle-popover': 'Toggle popover',
  'show-modal': 'Open modal dialog',
  close: 'Close dialog',
  'request-close': 'Request dialog closure',
  event: 'Dispatch event; no built-in change',
  none: 'No native action',
} as const;

function diagram(rows: Analysis['rows']): VNode {
  const targets = new Map<string, number>();
  const nodes: VNode[] = [];
  rows.forEach((row, i) => {
    const y = 16 + i * 26;
    nodes.push(h('text', { x: 2, y: y + 4 }, i + 1), h('circle', { cx: 28, cy: y, r: 3 }));
    if (row.targetKey === null) {
      nodes.push(h('path', { d: `M32 ${y}h26m4 -3l6 6m0 -6l-6 6`, class: 'wire-broken' }));
      return;
    }
    let destY = targets.get(row.targetKey);
    if (destY === undefined) {
      destY = y;
      targets.set(row.targetKey, y);
      nodes.push(
        h('circle', { cx: 110, cy: y, r: 3 }),
        h('text', { x: 118, y: y + 4 }, `#${row.target.slice(0, 14)}`),
      );
    }
    nodes.push(
      h('path', {
        d: `M32 ${y}C66 ${y} 76 ${destY} 106 ${destY}`,
        class: row.effect === 'none' ? 'wire-broken' : 'wire-connected',
      }),
    );
  });
  return h(
    'svg',
    {
      class: 'wiring-diagram',
      viewBox: `0 0 230 ${rows.length * 26 + 6}`,
      'aria-hidden': 'true',
      focusable: 'false',
    },
    nodes,
  );
}

export function reportView(model: Analysis): VNode[] {
  const labels = new Map(model.targets.map((target) => [target.key, target.label]));
  return [
    h(
      'nav',
      { class: 'results-nav', 'aria-label': 'Results sections' },
      h('a', { href: '#wiring-map' }, 'Wiring map'),
      h('a', { href: '#wiring-findings' }, 'Findings'),
      h('a', { href: '#wiring-stack' }, 'Stacking'),
    ),
    h('h2', { id: 'wiring-map' }, 'Wiring map'),
    model.rows.length
      ? h(
          'div',
          { class: 'wire-pair' },
          h(
            'div',
            { class: 'table-wrap', role: 'region', 'aria-label': 'Invoker connections', tabindex: 0 },
            h(
              'table',
              { class: 'table' },
              h('caption', { class: 'visually-hidden' }, 'Invoker connections in source order'),
              h(
                'thead',
                {},
                h(
                  'tr',
                  {},
                  ['Invoker', 'Method', 'Target', 'Effect', 'Status'].map((label) =>
                    h('th', { scope: 'col' }, label),
                  ),
                ),
              ),
              h(
                'tbody',
                {},
                model.rows.map((row, i) =>
                  h(
                    'tr',
                    {},
                    h(
                      'th',
                      { scope: 'row' },
                      `${i + 1}. ${row.name || '(no name)'}`,
                      h('code', { class: 'wire-source' }, row.source),
                    ),
                    h(
                      'td',
                      {},
                      h('code', {}, row.method),
                      row.action ? h('span', { class: 'wire-source' }, row.action) : null,
                    ),
                    h('td', {}, row.target ? h('code', {}, `#${row.target}`) : 'Not specified'),
                    h('td', {}, EFFECT_LABELS[row.effect]),
                    h('td', {}, row.status),
                  ),
                ),
              ),
            ),
          ),
          diagram(model.rows),
        )
      : h('p', {}, 'No declarative invoker attributes found in this fragment.'),
    h('h2', { id: 'wiring-findings' }, 'Findings and fixes'),
    model.findings.length
      ? h(
          'ul',
          { class: 'fixes', role: 'list' },
          model.findings.map((item) =>
            h(
              'li',
              { class: 'fix', 'data-finding': item.code },
              h('h3', { class: 'fix-title' }, `${item.severity}: ${item.message}`),
              h('p', {}, item.fix),
              h('a', { href: item.source }, 'Read the rule'),
            ),
          ),
        )
      : h('p', {}, 'No wiring issues found in this markup.'),
    h('h2', { id: 'wiring-stack' }, 'Stacking and dismissal'),
    h(
      'p',
      {},
      'Containment is visible in the markup. The open stack also depends on which control was used and what was already open.',
    ),
    model.targets.length
      ? h(
          'ul',
          {},
          model.targets.map((target) =>
            h(
              'li',
              {},
              h('strong', {}, target.label),
              ` (${target.mode}). `,
              target.parent !== null && labels.has(target.parent)
                ? `Inside ${labels.get(target.parent)}. `
                : 'No enclosing target in this tree. ',
              target.dismiss,
            ),
          ),
        )
      : h('p', {}, 'No popovers or dialogs found.'),
  ];
}
