import { h, rich } from '../view/h';
import { codeBlock } from '../view/code';
import type { VElement, VNode } from '../view/h';
import { elementLabel } from './model';
import type { Analysis } from './model';
import type { AccNode, TraceStep } from './types';

export const OUTCOMES = {
  used: 'Used',
  skipped: 'Skipped',
  empty: 'Skipped: empty',
  'not-reached': 'Not reached',
} as const;
const SPOKEN_ROLES: Readonly<Record<string, string>> = {
  searchbox: 'search text field',
  textbox: 'text field',
  'html-input-password': 'secure text field',
  'html-summary': 'disclosure button',
  'graphics-document': 'graphic',
};

export function traceView(trace: ReadonlyArray<TraceStep>): VElement {
  return h(
    'ol',
    { class: 'ladder name-ladder' },
    trace.map((step) =>
      h(
        'li',
        {
          class: 'ladder-step flow',
          'data-outcome': step.outcome === 'used' ? 'decided' : step.outcome,
          'data-step': step.id,
        },
        h(
          'p',
          { class: 'ladder-head' },
          h('span', { class: 'ladder-name' }, `${step.id}: `, ...rich(step.source)),
          h(
            'span',
            { class: 'ladder-outcome' },
            step.outcome === 'used' ? h('strong', {}, OUTCOMES[step.outcome]) : OUTCOMES[step.outcome],
          ),
        ),
        h('p', { class: 'ladder-text' }, ...rich(step.explanation)),
        step.children.length
          ? h(
              'details',
              { class: 'name-recursion flow' },
              h('summary', {}, `Show ${step.source} traversal`),
              traceView(step.children),
            )
          : null,
      ),
    ),
  );
}

const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);
const sourceText = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export function source(node: AccNode): string {
  if (node.tag === '#text') return sourceText(node.text);
  if (node.tag.startsWith('#')) return '';
  const attributes = Object.entries(node.attributes)
    .map(([key, value]) => ` ${key}="${sourceText(value)}"`)
    .join('');
  return `<${node.tag}${attributes}>${VOID.has(node.tag) ? '' : `${node.children.map(source).join('')}</${node.tag}>`}`;
}

export function optionsView(model: Analysis): VNode[] {
  return model.elements.map((node, index) =>
    h('option', { value: index, selected: index === model.selected }, elementLabel(node)),
  );
}

/** A rough screen reader announcement: the name, then the role in words. */
export function announcedAs(model: Analysis): string {
  return `${model.name.value ? `${model.name.value}, ` : ''}${SPOKEN_ROLES[model.role] ?? model.role}`;
}

/** WCAG Understanding page for a check, or null when the check isn't tied to a criterion. */
export function understandingUrl(wcag: '4.1.2' | '2.5.3' | null): string | null {
  if (!wcag) return null;
  return `https://www.w3.org/WAI/WCAG22/Understanding/${wcag === '2.5.3' ? 'label-in-name' : 'name-role-value'}.html`;
}

export function verdictView(model: Analysis): VNode[] {
  return [
    h('p', { class: 'name-verdict', 'data-name-verdict': true }, model.verdict),
    h('p', {}, `Roughly announced as: ${announcedAs(model)}.`),
    h(
      'p',
      { class: 'muted' },
      'Exact wording, role exposure, state announcements, and order vary by browser and screen reader.',
    ),
  ];
}

export function analysisView(model: Analysis): VNode[] {
  return [
    h(
      'nav',
      { class: 'results-nav', 'aria-label': 'Results sections' },
      [
        ['name-trace', 'Trace'],
        ['name-description', 'Description'],
        ['name-checks', 'Checks'],
      ].map(([id, label]) => h('a', { href: `#${id}` }, label)),
    ),
    model.cssUnknown
      ? h(
          'p',
          { class: 'notice', 'data-css-limit': true },
          'This HTML contains a class or a style element. Class-based CSS hiding, stylesheet layout, and CSS-generated content (::before/::after) cannot be computed from this markup.',
        )
      : null,
    h(
      'details',
      { class: 'as-css flow' },
      h('summary', {}, 'Show selected element as source'),
      codeBlock(source(model.node), 'Selected element HTML'),
    ),
    h('h2', { id: 'name-trace' }, 'Which source wins?'),
    traceView(model.name.trace),
    h('h2', { id: 'name-description' }, 'Description'),
    h('p', { 'data-name-description': true }, model.description.value || 'No additional description.'),
    h(
      'details',
      { class: 'as-css flow' },
      h('summary', {}, 'Show description computation'),
      traceView(model.description.trace),
    ),
    h('h2', { id: 'name-checks' }, 'Checks and fixes'),
    model.checks.length
      ? h(
          'ul',
          { class: 'fixes', role: 'list', 'data-name-checks': true },
          model.checks.map((check) =>
            h(
              'li',
              { class: 'fix', 'data-check': check.code },
              h('h3', { class: 'fix-title' }, check.message),
              check.wcag
                ? h(
                    'p',
                    {},
                    h('a', { href: understandingUrl(check.wcag) ?? undefined }, `WCAG ${check.wcag}`),
                  )
                : null,
              h('p', {}, check.fix),
              codeBlock(check.snippet, check.message),
            ),
          ),
        )
      : h('p', {}, 'No issues found by these markup checks. This is not a complete accessibility audit.'),
  ];
}
