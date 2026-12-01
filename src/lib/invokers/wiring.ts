import { parse, type DefaultTreeAdapterTypes } from 'parse5';
import { readParse5Node } from '../accname/adapters/parse5';
import { hiddenSelf, isLabelable } from '../accname/tree';
import { roleOf, inputType } from '../accname/role';
import { computeName } from '../accname/compute';
import type { AccNode } from '../accname/types';

const HTML = 'http://www.w3.org/1999/xhtml';
export const SVG = 'http://www.w3.org/2000/svg';
const SHADOW_HOSTS = new Set(
  'article aside blockquote body div footer h1 h2 h3 h4 h5 h6 header main nav p section span'.split(' '),
);
const RESERVED_CUSTOM = new Set(
  'annotation-xml color-profile font-face font-face-src font-face-uri font-face-format font-face-name missing-glyph'.split(
    ' ',
  ),
);
const MAX_DEPTH = 48;
export class WorkLimit extends Error {}

interface Scope {
  template: boolean;
  ids: Map<string, WireNode>;
  duplicates: Set<string>;
}

export interface WireNode extends AccNode {
  children: WireNode[];
  parent: WireNode | null;
  scope: Scope;
  key: string;
  source: string;
  html: boolean;
  namespace: string;
  index: number;
  end: number;
  labels: WireNode[];
  firstControl: WireNode | null;
  firstLegend: WireNode | null;
  markupHidden: boolean;
  fieldsetDisabled: boolean;
  inert: boolean;
  enclosingForm: WireNode | null;
  enclosingTarget: WireNode | null;
  popover: 'auto' | 'hint' | 'manual' | null;
  dialog: boolean;
  cost: number;
}

export interface Index {
  nodes: WireNode[];
  activeIds: Set<string>;
  templateIds: Set<string>;
  name(node: WireNode): string;
}

type Raw = DefaultTreeAdapterTypes.Node;
interface Frame {
  raw: Raw;
  parent: WireNode | null;
  scope: Scope;
  inert: boolean;
  hidden: boolean;
  depth: number;
}

function scope(template: boolean): Scope {
  return { template, ids: new Map(), duplicates: new Set() };
}

export function popoverMode(value: string | undefined): WireNode['popover'] {
  if (value === undefined) return null;
  const mode = value.toLowerCase();
  return mode === '' || mode === 'auto' ? 'auto' : mode === 'hint' ? 'hint' : 'manual';
}

export function indexMarkup(html: string): Index {
  // parse5 constructs data, never a browsing context. Locations retain the actual opening tags.
  const stack: Frame[] = [
    {
      raw: parse(html, { sourceCodeLocationInfo: true }),
      parent: null,
      depth: 0,
      scope: scope(false),
      inert: false,
      hidden: false,
    },
  ];
  const nodes: WireNode[] = [];
  const activeIds = new Set<string>();
  const templateIds = new Set<string>();
  const shadowHosts = new Set<WireNode>();
  let frame: Frame | undefined;
  while ((frame = stack.pop())) {
    const { raw, parent, scope: tree, depth } = frame;
    if (depth > MAX_DEPTH)
      throw new WorkLimit(`HTML nesting exceeds ${MAX_DEPTH} levels. Shorten the fragment.`);
    const element = 'tagName' in raw ? raw : null;
    if (!element && !('childNodes' in raw) && !('value' in raw)) continue;
    const { attributes, tag, children, text } = readParse5Node(raw, true);
    const isHtml = element?.namespaceURI === HTML;
    if ('content' in raw) {
      const mode = attributes['shadowrootmode']?.toLowerCase();
      const shadow =
        (mode === 'open' || mode === 'closed') &&
        parent?.html &&
        !shadowHosts.has(parent) &&
        (SHADOW_HOSTS.has(parent.tag) ||
          (/^[a-z]/.test(parent.tag) && parent.tag.includes('-') && !RESERVED_CUSTOM.has(parent.tag)));
      // The consumed DSD template is not an element in the light tree. Ordinary contents
      // live in a disconnected fragment, including any shadow declarations nested there.
      stack.push({
        raw: raw.content,
        parent: null,
        scope: scope(tree.template || !shadow),
        depth: depth + 1,
        inert: frame.inert || !shadow,
        hidden: frame.hidden || !shadow,
      });
      if (shadow) {
        shadowHosts.add(parent);
        continue;
      }
    }
    const location = element?.sourceCodeLocation?.startTag;
    const source = location ? html.slice(location.startOffset, location.endOffset) : `<${tag}>`;
    const isFirstLegend =
      isHtml && tag === 'legend' && parent?.html && parent.tag === 'fieldset' && !parent.firstLegend;
    const node: WireNode = {
      tag,
      attributes,
      parent,
      children: [],
      text,
      lookupId: (id) => tree.ids.get(id) ?? null,
      associatedLabels: () => node.labels,
      key: `node-${nodes.length}`,
      source,
      html: isHtml,
      namespace: element?.namespaceURI ?? '',
      scope: tree,
      index: nodes.length,
      end: nodes.length,
      labels: [],
      firstControl: null,
      firstLegend: null,
      markupHidden: frame.hidden,
      fieldsetDisabled: !!(
        parent?.fieldsetDisabled ||
        (parent?.html &&
          parent.tag === 'fieldset' &&
          parent.attributes['disabled'] !== undefined &&
          !isFirstLegend)
      ),
      inert: frame.inert || (isHtml && attributes['inert'] !== undefined),
      enclosingForm: parent?.html && parent.tag === 'form' ? parent : (parent?.enclosingForm ?? null),
      enclosingTarget: parent?.popover || parent?.dialog ? parent : (parent?.enclosingTarget ?? null),
      popover: isHtml ? popoverMode(attributes['popover']) : null,
      dialog: isHtml && tag === 'dialog',
      cost: 1 + Math.ceil(((element ? source.length : 0) + text.length) / 32),
    };
    if (isFirstLegend) parent.firstLegend = node;
    node.markupHidden ||= hiddenSelf(node);
    if (isHtml && isLabelable(node)) node.firstControl = node;
    if (parent) parent.children.push(node);
    nodes.push(node);
    const id = attributes['id'];
    if (id) {
      (tree.template ? templateIds : activeIds).add(id);
      if (tree.ids.has(id)) tree.duplicates.add(id);
      else tree.ids.set(id, node);
    }
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child) {
        stack.push({
          raw: child,
          parent: node,
          scope: tree,
          depth: depth + 1,
          inert: node.inert,
          hidden: node.markupHidden,
        });
      }
    }
  }
  // Postorder subtree ranges and the first labelable descendant; then associate labels in tree order.
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (node?.parent) {
      node.parent.end = Math.max(node.parent.end, node.end);
      if (
        node.firstControl &&
        (!node.parent.firstControl || node.firstControl.index < node.parent.firstControl.index)
      ) {
        node.parent.firstControl = node.firstControl;
      }
    }
  }
  for (const node of nodes) {
    if (!node.html || node.tag !== 'label') continue;
    const id = node.attributes['for'];
    const control = id === undefined ? node.firstControl : node.scope.ids.get(id);
    if (control?.html && isLabelable(control)) control.labels.push(node);
  }
  // One shared allowance across ALL controls, not a fresh allowance for each overlapping
  // labelledby/label traversal. Charge fan-out and embedded controls' descendant scans too.
  let remaining = 128 + 16 * (nodes.length + Math.ceil(html.length / 16));
  function charge(accNode: AccNode, depth: number): void {
    const node = accNode as WireNode;
    remaining -= node.cost + node.children.length + node.labels.length;
    if (node.tag === 'summary' || (node.tag === 'img' && node.parent?.tag === 'figure')) {
      remaining -= node.parent?.children.length ?? 0;
    }
    if (['textbox', 'listbox', 'combobox', 'searchbox', 'html-input-password'].includes(roleOf(node))) {
      remaining -= node.end - node.index;
    }
    if (depth > MAX_DEPTH || remaining < 0)
      throw new WorkLimit(
        'Accessible-name traversal limit reached. Shorten nested or repeated label references.',
      );
  }
  return { nodes, activeIds, templateIds, name: (node) => computeName(node, charge).value };
}

export type Method = 'commandfor' | 'popovertarget' | 'interestfor';
export type PopoverEffect = 'toggle-popover' | 'show-popover' | 'hide-popover';
export type DialogEffect = 'show-modal' | 'close' | 'request-close';
export type Effect = PopoverEffect | DialogEffect | 'event' | 'none';
export const POPOVER_COMMANDS = ['toggle-popover', 'show-popover', 'hide-popover'] as const;
export const DIALOG_COMMANDS = ['show-modal', 'close', 'request-close'] as const;
export const isPopoverCommand = (s: string): s is PopoverEffect =>
  POPOVER_COMMANDS.some((value) => value === s);
export const isDialogCommand = (s: string): s is DialogEffect => DIALOG_COMMANDS.some((value) => value === s);

export function eligible(node: WireNode, method: Method): boolean {
  if (method === 'interestfor')
    return (
      (node.html && ['a', 'area', 'button'].includes(node.tag)) ||
      (node.namespace === SVG && node.tag === 'a')
    );
  if (!node.html) return false;
  if (node.tag === 'button') return true;
  return (
    method === 'popovertarget' &&
    node.tag === 'input' &&
    ['button', 'submit', 'reset', 'image'].includes(inputType(node))
  );
}

export function formAction(node: WireNode): string | null {
  const external = node.attributes['form'];
  const owner = external === undefined ? node.enclosingForm : node.scope.ids.get(external);
  if (!owner?.html || owner.tag !== 'form') return null;
  const type = node.attributes['type']?.toLowerCase();
  if (type === 'button') return null;
  if (type === 'reset') return 'resets its form';
  if (
    node.tag === 'button' &&
    type !== 'submit' &&
    (node.attributes['commandfor'] !== undefined ||
      node.attributes['command'] !== undefined ||
      node.parent?.tag === 'select')
  ) {
    return 'has the Auto type with a form owner and returns before invoking';
  }
  return 'submits its form';
}
