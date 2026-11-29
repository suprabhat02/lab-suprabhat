import { inputType } from '../accname/role';
import { attr, descendants, hiddenSelf } from '../accname/tree';
import type { AccNode } from '../accname/types';

/**
 * Sequential focus navigation from markup alone, following the HTML standard:
 * https://html.spec.whatwg.org/multipage/interaction.html#sequential-focus-navigation
 *
 * The page is never rendered, so styling from classes or stylesheets, scripts and shadow trees are
 * out of reach; the checks in checks.ts say so where it matters.
 */

/** Why an element is a focus stop. */
export type StopReason = 'native' | 'tabindex' | 'contenteditable';

/** Why a focusable-looking element is not a Tab stop. */
export type SkipReason =
  'negative-tabindex' | 'disabled' | 'hidden' | 'inert' | 'closed-details' | 'closed-dialog' | 'radio-group';

export interface Stop {
  /** 1-based position in Tab order. */
  readonly position: number;
  readonly node: AccNode;
  /** The parsed tabindex, or null when absent or invalid. */
  readonly tabindex: number | null;
  readonly reason: StopReason;
  /** Position in document order among all stops, to show how far a positive tabindex moved it. */
  readonly domIndex: number;
}

export interface Skipped {
  readonly node: AccNode;
  readonly reason: SkipReason;
  /** For a radio group: the radio that takes the stop instead. */
  readonly instead?: AccNode;
}

export interface FocusOrder {
  readonly stops: ReadonlyArray<Stop>;
  readonly skipped: ReadonlyArray<Skipped>;
  /** Elements whose tabindex value isn't a valid integer, so the browser ignores it. */
  readonly invalidTabindex: ReadonlyArray<AccNode>;
}

const FORM_CONTROLS = new Set(['button', 'input', 'select', 'textarea']);

/** The HTML "rules for parsing integers": optional whitespace and sign, then digits. */
export function parseTabindex(value: string | undefined): number | null {
  if (value === undefined) return null;
  const match = /^[\t\n\f\r ]*([+-]?\d+)/.exec(value);
  if (!match?.[1]) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function isContentEditable(node: AccNode): boolean {
  const value = attr(node, 'contenteditable');
  if (value === undefined) return false;
  return ['', 'true', 'plaintext-only'].includes(value.trim().toLowerCase());
}

/** The first summary child of a details element is its interactive summary. */
function isDetailsSummary(node: AccNode): boolean {
  return (
    node.tag === 'summary' &&
    node.parent?.tag === 'details' &&
    node.parent.children.find((child) => child.tag === 'summary') === node
  );
}

/** Focusable without a tabindex attribute. */
export function isNativelyFocusable(node: AccNode): boolean {
  switch (node.tag) {
    case 'a':
    case 'area':
      return attr(node, 'href') !== undefined;
    case 'button':
    case 'select':
    case 'textarea':
    case 'iframe':
      return true;
    case 'input':
      return inputType(node) !== 'hidden' && attr(node, 'type')?.toLowerCase() !== 'hidden';
    case 'audio':
    case 'video':
      return attr(node, 'controls') !== undefined;
    case 'summary':
      return isDetailsSummary(node);
    default:
      return false;
  }
}

/**
 * Disabled form controls can't be focused: the control itself, or one inside a disabled fieldset
 * unless it's in that fieldset's first legend.
 */
export function isDisabled(node: AccNode): boolean {
  if (!FORM_CONTROLS.has(node.tag)) return false;
  if (attr(node, 'disabled') !== undefined) return true;
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (parent.tag !== 'fieldset' || attr(parent, 'disabled') === undefined) continue;
    const legend = parent.children.find((item) => item.tag === 'legend');
    if (!legend || legend !== child) return true;
  }
  return false;
}

/** Why the element can't be focused at all because of where it sits, or null. */
function blockedBy(node: AccNode): SkipReason | null {
  // aria-hidden does not stop focus; checks.ts reports focus stops inside it instead.
  if (hiddenSelf(node, false)) return 'hidden';
  if (attr(node, 'inert') !== undefined) return 'inert';
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (hiddenSelf(parent, false)) return 'hidden';
    if (attr(parent, 'inert') !== undefined) return 'inert';
    if (parent.tag === 'details' && attr(parent, 'open') === undefined && !isDetailsSummary(child)) {
      return 'closed-details';
    }
    if (parent.tag === 'dialog' && attr(parent, 'open') === undefined) return 'closed-dialog';
  }
  return null;
}

/** Radios share a group when they share a name and a form owner. */
function radioGroupKey(node: AccNode): string | null {
  if (node.tag !== 'input' || attr(node, 'type')?.toLowerCase() !== 'radio') return null;
  const name = attr(node, 'name');
  if (!name) return null;
  let owner = attr(node, 'form') ?? '';
  if (!owner) {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (parent.tag === 'form') {
        owner = `#form:${descendants(rootOf(parent)).indexOf(parent)}`;
        break;
      }
    }
  }
  return `${owner}\u0000${name}`;
}

const rootOf = (node: AccNode): AccNode => (node.parent ? rootOf(node.parent) : node);

export function computeFocusOrder(root: AccNode): FocusOrder {
  const elements = descendants(root).filter((node) => !node.tag.startsWith('#'));
  const candidates: Array<{ node: AccNode; tabindex: number | null; reason: StopReason }> = [];
  const skipped: Skipped[] = [];
  const invalidTabindex: AccNode[] = [];

  for (const node of elements) {
    const raw = attr(node, 'tabindex');
    const tabindex = parseTabindex(raw);
    if (raw !== undefined && tabindex === null) invalidTabindex.push(node);
    const native = isNativelyFocusable(node);
    const editable = isContentEditable(node);
    if (!native && !editable && tabindex === null) continue;

    const blocked = blockedBy(node);
    if (blocked) {
      skipped.push({ node, reason: blocked });
      continue;
    }
    if (isDisabled(node)) {
      skipped.push({ node, reason: 'disabled' });
      continue;
    }
    if (tabindex !== null && tabindex < 0) {
      skipped.push({ node, reason: 'negative-tabindex' });
      continue;
    }
    candidates.push({
      node,
      tabindex,
      reason: native ? 'native' : editable ? 'contenteditable' : 'tabindex',
    });
  }

  // One stop per radio group: the checked radio, or the first one when none is checked.
  const groups = new Map<string, AccNode[]>();
  for (const { node } of candidates) {
    const key = radioGroupKey(node);
    if (key) groups.set(key, [...(groups.get(key) ?? []), node]);
  }
  const keep = new Set<AccNode>();
  for (const radios of groups.values()) {
    const chosen = radios.find((radio) => attr(radio, 'checked') !== undefined) ?? radios[0];
    if (!chosen) continue;
    keep.add(chosen);
    for (const radio of radios) {
      if (radio !== chosen) skipped.push({ node: radio, reason: 'radio-group', instead: chosen });
    }
  }
  const inOrder = candidates.filter(({ node }) => !radioGroupKey(node) || keep.has(node));

  // Positive tabindex first, ascending, ties in document order; then everything else in document
  // order. Array.prototype.sort is stable, so document order survives within each value.
  const ranked = inOrder
    .map((candidate, domIndex) => ({ ...candidate, domIndex }))
    .sort((a, b) => rank(a.tabindex) - rank(b.tabindex));

  const order = new Map(elements.map((node, index) => [node, index]));
  skipped.sort((a, b) => (order.get(a.node) ?? 0) - (order.get(b.node) ?? 0));

  return {
    stops: ranked.map((candidate, index) => ({ ...candidate, position: index + 1 })),
    skipped,
    invalidTabindex,
  };
}

/** Sort key: positive values by size, then 0 and native stops last (as "infinity"). */
const rank = (tabindex: number | null): number =>
  tabindex !== null && tabindex > 0 ? tabindex : Number.MAX_SAFE_INTEGER;
