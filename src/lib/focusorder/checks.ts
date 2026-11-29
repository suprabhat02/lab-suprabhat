import { computeName } from '../accname/compute';
import { isInteractive, roleOf } from '../accname/role';
import { attr } from '../accname/tree';
import type { AccNode } from '../accname/types';
import { isNativelyFocusable } from './order';
import type { FocusOrder } from './order';

export type Wcag = '2.4.3' | '4.1.2' | '2.1.1' | '1.3.2';

export interface FocusCheck {
  readonly code:
    | 'positive-tabindex'
    | 'no-role'
    | 'no-name'
    | 'hidden-from-readers'
    | 'nested-interactive'
    | 'removed-from-order'
    | 'invalid-tabindex'
    | 'visual-order';
  readonly message: string;
  readonly fix: string;
  readonly snippet: string;
  readonly wcag: Wcag;
  /** The elements it applies to. */
  readonly nodes: ReadonlyArray<AccNode>;
  /** Markup can only hint at this; a person has to confirm it on the rendered page. */
  readonly manual: boolean;
}

/** Roles that say nothing about what a keyboard stop does. */
const STATIC_ROLES = new Set([
  'generic',
  'none',
  'presentation',
  'paragraph',
  'heading',
  'list',
  'listitem',
  'term',
  'definition',
  'blockquote',
  'caption',
  'code',
  'emphasis',
  'strong',
  'time',
  'deletion',
  'insertion',
  'subscript',
  'superscript',
]);

/** Inline styles that can make the visual order differ from the DOM (and so the focus) order. */
const REORDER =
  /(?:^|;)\s*(?:order\s*:\s*-?\d|flex-direction\s*:\s*(?:row|column)-reverse|flex-flow\s*:[^;]*-reverse|grid-(?:area|row|column)(?:-start|-end)?\s*:|position\s*:\s*(?:absolute|fixed)|float\s*:\s*(?:left|right|inline-start|inline-end))/i;

const insideAriaHidden = (node: AccNode): boolean => {
  for (let parent: AccNode | null = node; parent; parent = parent.parent) {
    if (attr(parent, 'aria-hidden')?.trim().toLowerCase() === 'true') return true;
  }
  return false;
};

const interactiveAncestor = (node: AccNode): AccNode | null => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (isNativelyFocusable(parent) || isInteractive(parent)) return parent;
  }
  return null;
};

export function checkFocusOrder(order: FocusOrder): ReadonlyArray<FocusCheck> {
  const checks: FocusCheck[] = [];
  const add = (check: Omit<FocusCheck, 'nodes'>, nodes: ReadonlyArray<AccNode>) => {
    if (nodes.length) checks.push({ ...check, nodes });
  };
  const stops = order.stops.map((stop) => stop.node);

  add(
    {
      code: 'positive-tabindex',
      message: 'A positive tabindex moves these ahead of everything else on the page.',
      fix: 'Use tabindex="0" (or none, on a native control) and put the element where it belongs in the source.',
      snippet: '<button>Search</button>',
      wcag: '2.4.3',
      manual: false,
    },
    order.stops.filter((stop) => (stop.tabindex ?? 0) > 0).map((stop) => stop.node),
  );

  add(
    {
      code: 'no-role',
      message: 'These are Tab stops with no interactive role, so a screen reader announces nothing useful.',
      fix: 'Use a native control, or give the element a role and the keyboard behaviour that role promises.',
      snippet: '<button type="button">Open menu</button>',
      wcag: '4.1.2',
      manual: false,
    },
    stops.filter((node) => STATIC_ROLES.has(roleOf(node))),
  );

  add(
    {
      code: 'no-name',
      message: 'These Tab stops have no accessible name.',
      fix: 'Give each one a visible label or text content that says what it does.',
      snippet: '<button><svg aria-hidden="true">…</svg> Close</button>',
      wcag: '4.1.2',
      manual: false,
    },
    // Inside aria-hidden the name is empty by definition; hidden-from-readers reports those.
    stops.filter(
      (node) => !STATIC_ROLES.has(roleOf(node)) && !insideAriaHidden(node) && !computeName(node).value,
    ),
  );

  add(
    {
      code: 'hidden-from-readers',
      message: 'These can take focus inside aria-hidden="true", so a screen reader user lands on nothing.',
      fix: 'Remove aria-hidden, or make the content truly unavailable with hidden or inert.',
      snippet: '<div inert>\n  <a href="/offers">Offers</a>\n</div>',
      wcag: '4.1.2',
      manual: false,
    },
    stops.filter(insideAriaHidden),
  );

  add(
    {
      code: 'nested-interactive',
      message: 'These Tab stops sit inside another control, so focus and the announced role are unclear.',
      fix: 'Put the controls side by side instead of one inside the other.',
      snippet: '<a href="/report">Report</a>\n<button type="button">Share</button>',
      wcag: '4.1.2',
      manual: false,
    },
    stops.filter((node) => interactiveAncestor(node) !== null),
  );

  add(
    {
      code: 'removed-from-order',
      message: 'tabindex="-1" takes these controls out of the Tab order.',
      fix: 'Keep it only where a script moves focus here, such as a roving tabindex in a toolbar or tabs; otherwise remove it.',
      snippet: '<a href="/pricing">Pricing</a>',
      wcag: '2.1.1',
      manual: true,
    },
    order.skipped
      .filter((item) => item.reason === 'negative-tabindex' && isNativelyFocusable(item.node))
      .map((item) => item.node),
  );

  add(
    {
      code: 'invalid-tabindex',
      message: 'These tabindex values are not whole numbers, so browsers ignore them.',
      fix: 'Use 0 to add an element to the Tab order or -1 to make it focusable by script only.',
      snippet: '<div role="region" aria-label="Results" tabindex="0">…</div>',
      wcag: '2.4.3',
      manual: false,
    },
    order.invalidTabindex,
  );

  const reordered = stops.filter((node) => {
    for (let parent: AccNode | null = node; parent; parent = parent.parent) {
      if (REORDER.test((attr(parent, 'style') ?? '').replace(/\/\*[\s\S]*?\*\//g, ''))) return true;
    }
    return false;
  });
  add(
    {
      code: 'visual-order',
      message:
        'Inline styles here (order, a reversed direction, grid placement, absolute position or float) can show these in a different order from the Tab order.',
      fix: 'Check the page with the keyboard. If focus jumps around, change the source order to match what people see.',
      snippet: '<nav>\n  <a href="/">Home</a>\n  <a href="/docs">Docs</a>\n</nav>',
      wcag: '1.3.2',
      manual: true,
    },
    reordered,
  );

  return checks;
}
