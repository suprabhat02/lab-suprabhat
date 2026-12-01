import { parse } from 'parse5';
import type { DefaultTreeAdapterTypes } from 'parse5';
import { adaptTree } from '../tree';
import type { AccNode } from '../types';

/** Read one parser node without recursively adapting its descendants. */
export function readParse5Node(node: DefaultTreeAdapterTypes.Node, qualifiedAttributes = false) {
  const attributes: Record<string, string> = Object.create(null);
  if ('attrs' in node) {
    for (const attr of node.attrs)
      attributes[qualifiedAttributes && attr.prefix ? `${attr.prefix}:${attr.name}` : attr.name] = attr.value;
  }
  return {
    tag: 'tagName' in node ? node.tagName : node.nodeName,
    attributes,
    text: 'value' in node ? node.value : '',
    children: 'childNodes' in node ? node.childNodes : [],
  };
}

export function parseHtml(html: string): AccNode {
  return adaptTree<DefaultTreeAdapterTypes.Node>(parse(html, { scriptingEnabled: false }), readParse5Node);
}
