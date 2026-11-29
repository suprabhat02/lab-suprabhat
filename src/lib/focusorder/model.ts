import { err, ok } from '../cascade/types';
import type { Result } from '../cascade/types';
import { computeName } from '../accname/compute';
import { roleOf } from '../accname/role';
import { attr, descendants } from '../accname/tree';
import type { AccNode } from '../accname/types';
import { checkFocusOrder } from './checks';
import type { FocusCheck } from './checks';
import { computeFocusOrder } from './order';
import type { SkipReason, Stop } from './order';
import { validateMarkup } from './share';

export const DEFAULT_HTML = `<a href="#main">Skip to content</a>
<nav aria-label="Main">
  <a href="/">Home</a>
  <a href="/docs" tabindex="2">Docs</a>
  <div tabindex="0">Menu</div>
</nav>
<main id="main">
  <input type="search" aria-label="Search the docs">
  <button tabindex="-1">Clear</button>
  <button><svg aria-hidden="true"></svg></button>
  <div aria-hidden="true"><a href="/offer">Offer</a></div>
</main>`;

export interface StopView {
  readonly position: number;
  readonly role: string;
  readonly name: string;
  readonly source: string;
  readonly tabindex: number | null;
  /** How many places a positive tabindex moved it ahead of document order (0 when it didn't). */
  readonly jumped: number;
  readonly issues: ReadonlyArray<FocusCheck['code']>;
}

export interface SkippedView {
  readonly source: string;
  readonly reason: SkipReason;
  readonly instead: string | null;
}

export interface CheckView extends Omit<FocusCheck, 'nodes'> {
  /** Opening tags of the elements it applies to. */
  readonly elements: ReadonlyArray<string>;
}

export interface Analysis {
  readonly stops: ReadonlyArray<StopView>;
  readonly skipped: ReadonlyArray<SkippedView>;
  readonly checks: ReadonlyArray<CheckView>;
  /** Classes or a style element: styling this tool can't see may hide or reorder things. */
  readonly cssUnknown: boolean;
  readonly verdict: string;
}

/** The opening tag only, attributes in source order, so a stop is recognisable in the list. */
export function openingTag(node: AccNode): string {
  const attributes = Object.entries(node.attributes)
    .map(([key, value]) => (value === '' ? ` ${key}` : ` ${key}="${value}"`))
    .join('');
  const tag = `<${node.tag}${attributes}>`;
  return tag.length > 96 ? `${tag.slice(0, 95)}…>` : tag;
}

function stopView(stop: Stop, checks: ReadonlyArray<FocusCheck>): StopView {
  return {
    position: stop.position,
    role: roleOf(stop.node),
    name: computeName(stop.node).value,
    source: openingTag(stop.node),
    tabindex: stop.tabindex,
    jumped: Math.max(0, stop.domIndex + 1 - stop.position),
    issues: checks.filter((check) => check.nodes.includes(stop.node)).map((check) => check.code),
  };
}

export function analyze(html: string, parse: (html: string) => AccNode): Result<Analysis> {
  const valid = validateMarkup(html);
  if (!valid.ok) return valid;
  if (!html.trim()) return err('Paste HTML to see the order the Tab key follows.');
  const root = parse(html);
  const order = computeFocusOrder(root);
  const checks = checkFocusOrder(order);
  const stops = order.stops.map((stop) => stopView(stop, checks));
  const first = stops[0];
  const jumpers = stops.filter((stop) => stop.jumped > 0).length;
  const verdict = !first
    ? 'Nothing here can be reached with the Tab key'
    : `${stops.length} Tab ${stops.length === 1 ? 'stop' : 'stops'}${
        jumpers
          ? `; ${jumpers} ${jumpers === 1 ? 'jumps' : 'jump'} ahead because of a positive tabindex`
          : ', in source order'
      }`;
  return ok({
    stops,
    skipped: order.skipped.map((item) => ({
      source: openingTag(item.node),
      reason: item.reason,
      instead: item.instead ? openingTag(item.instead) : null,
    })),
    checks: checks.map(({ nodes, ...check }) => ({ ...check, elements: nodes.map(openingTag) })),
    cssUnknown: descendants(root).some((node) => node.tag === 'style' || attr(node, 'class') !== undefined),
    verdict,
  });
}
