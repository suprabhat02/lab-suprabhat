import { h } from '../view/h';
import { codeBlock } from '../view/code';
import type { VNode } from '../view/h';
import type { FocusCheck, Wcag } from './checks';
import type { Analysis, StopView } from './model';
import type { SkipReason } from './order';

export const UNDERSTANDING: Readonly<Record<Wcag, string>> = {
  '2.4.3': 'focus-order',
  '4.1.2': 'name-role-value',
  '2.1.1': 'keyboard',
  '1.3.2': 'meaningful-sequence',
};

/** Short labels shown on a stop; the full wording is in Checks and fixes. */
export const ISSUE_LABELS: Readonly<Record<FocusCheck['code'], string>> = {
  'positive-tabindex': 'Positive tabindex',
  'no-role': 'No role',
  'no-name': 'No name',
  'hidden-from-readers': 'Inside aria-hidden',
  'nested-interactive': 'Inside another control',
  'removed-from-order': 'tabindex="-1"',
  'invalid-tabindex': 'Invalid tabindex',
  'visual-order': 'May look out of order',
};

export const SKIP_REASONS: Readonly<Record<SkipReason, string>> = {
  'negative-tabindex': 'tabindex is negative: focusable by script, never by Tab.',
  disabled: 'Disabled.',
  hidden: 'Hidden with the hidden attribute or an inline style.',
  inert: 'Inside an inert element.',
  'closed-details': 'Inside a closed details element; only its summary is reachable.',
  'closed-dialog': 'Inside a dialog that is not open.',
  'radio-group': 'Another radio in its group takes the group’s one Tab stop.',
};

const announce = (stop: StopView): string =>
  stop.name ? `${stop.role} “${stop.name}”` : `${stop.role}, no accessible name`;

function stopNote(stop: StopView): string | null {
  if (stop.jumped > 0) {
    return `tabindex="${stop.tabindex}" moves it ahead of ${stop.jumped} ${stop.jumped === 1 ? 'element' : 'elements'} before it in the source.`;
  }
  return null;
}

export function verdictView(model: Analysis): VNode[] {
  return [
    h('p', { class: 'focus-verdict', 'data-focus-verdict': true }, model.verdict),
    h(
      'p',
      { class: 'muted' },
      'Computed from the markup alone. Browsers can add stops this can’t see, such as scrollable areas, and Safari skips links by default unless the keyboard setting is on.',
    ),
  ];
}

export function analysisView(model: Analysis): VNode[] {
  return [
    h(
      'nav',
      { class: 'results-nav', 'aria-label': 'Results sections' },
      [
        ['focus-stops', 'Tab order'],
        ['focus-skipped', 'Not in the Tab order'],
        ['focus-checks', 'Checks'],
      ].map(([id, label]) => h('a', { href: `#${id}` }, label)),
    ),
    model.cssUnknown
      ? h(
          'p',
          { class: 'notice', 'data-css-limit': true },
          'This HTML has a class or a style element. Stylesheet rules can hide elements or change what people see first, and this markup-only check can’t apply them.',
        )
      : null,
    h('h2', { id: 'focus-stops' }, 'Tab order'),
    model.stops.length
      ? h(
          'ol',
          { class: 'focus-stops', role: 'list', 'data-focus-stops': true },
          model.stops.map((stop) =>
            h(
              'li',
              {
                class: 'focus-stop',
                'data-jumped': stop.jumped > 0 || undefined,
                'data-issues': stop.issues.length || undefined,
              },
              h('span', { class: 'focus-step', 'aria-hidden': 'true' }, stop.position),
              h(
                'div',
                { class: 'focus-body flow' },
                h(
                  'p',
                  { class: 'focus-name' },
                  h('span', { class: 'visually-hidden' }, `Stop ${stop.position}: `),
                  announce(stop),
                ),
                h('code', { class: 'focus-source' }, stop.source),
                stopNote(stop) ? h('p', { class: 'focus-note' }, stopNote(stop)) : null,
                stop.issues.length
                  ? h(
                      'ul',
                      { class: 'focus-issues', role: 'list', 'aria-label': 'Issues' },
                      stop.issues.map((code) => h('li', { class: 'focus-issue' }, ISSUE_LABELS[code])),
                    )
                  : null,
              ),
            ),
          ),
        )
      : h('p', {}, 'Nothing in this HTML can be reached with the Tab key.'),
    h('h2', { id: 'focus-skipped' }, 'Not in the Tab order'),
    model.skipped.length
      ? h(
          'ul',
          { class: 'focus-skipped', role: 'list', 'data-focus-skipped': true },
          model.skipped.map((item) =>
            h(
              'li',
              { class: 'flow' },
              h('code', { class: 'focus-source' }, item.source),
              h(
                'p',
                {},
                SKIP_REASONS[item.reason],
                item.instead ? h('span', {}, ' The stop goes to ', h('code', {}, item.instead), '.') : null,
              ),
            ),
          ),
        )
      : h('p', {}, 'Every focusable element is in the Tab order.'),
    h('h2', { id: 'focus-checks' }, 'Checks and fixes'),
    model.checks.length
      ? h(
          'ul',
          { class: 'fixes', role: 'list', 'data-focus-checks': true },
          model.checks.map((check) =>
            h(
              'li',
              { class: 'fix', 'data-check': check.code },
              h('h3', { class: 'fix-title' }, check.message),
              h(
                'p',
                {},
                h(
                  'a',
                  { href: `https://www.w3.org/WAI/WCAG22/Understanding/${UNDERSTANDING[check.wcag]}.html` },
                  `WCAG ${check.wcag}`,
                ),
                check.manual
                  ? h('span', { class: 'focus-manual' }, ' Confirm this on the rendered page.')
                  : null,
              ),
              h(
                'ul',
                { class: 'focus-elements', role: 'list', 'aria-label': 'Elements' },
                check.elements.map((element) => h('li', {}, h('code', {}, element))),
              ),
              h('p', {}, check.fix),
              codeBlock(check.snippet, check.message),
            ),
          ),
        )
      : h('p', {}, 'No issues found by these markup checks. This is not a complete keyboard audit.'),
  ];
}
