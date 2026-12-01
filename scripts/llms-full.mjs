// Build the full-text corpus from the same static HTML that visitors receive, plus one Markdown twin
// per indexable page at `<route>index.html.md` (the llms.txt convention for directory URLs).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';

const omitted = new Set(
  'script style template noscript svg math canvas iframe nav aside footer button input label legend select textarea'.split(
    ' ',
  ),
);
const blocks = new Set(
  'main section article div header figure figcaption blockquote p dl dt dd details summary fieldset form address'.split(
    ' ',
  ),
);
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const children = (node) => node.childNodes ?? [];
const collapse = (text) => text.replace(/[\t\n\f\r ]+/g, ' ');

function omittedNode(node) {
  return (
    omitted.has(node.tagName) ||
    attr(node, 'hidden') !== undefined ||
    attr(node, 'inert') !== undefined ||
    attr(node, 'aria-hidden')?.trim().toLowerCase() === 'true' ||
    attr(node, 'role') === 'navigation' ||
    /(?:^|\s)(?:hidden|visually-hidden|sr-only|js-only)(?:\s|$)/.test(attr(node, 'class') ?? '') ||
    /(?:^|;)\s*(?:display\s*:\s*none|(?:content-)?visibility\s*:\s*(?:hidden|collapse))\s*(?:!\s*important\s*)?(?:;|$)/i.test(
      attr(node, 'style') ?? '',
    )
  );
}

function rawText(node) {
  if (omittedNode(node)) return '';
  if (node.nodeName === '#text') return node.value;
  if (node.tagName === 'br') return '\n';
  return children(node).map(rawText).join('');
}

function code(node, block) {
  const text = block ? rawText(node) : collapse(rawText(node)).trim();
  if (!text) return '';
  const runs = [...text.matchAll(/`+/g)].map(([run]) => run.length + 1);
  const fence = '`'.repeat(Math.max(block ? 3 : 1, ...runs));
  if (block) return `${fence}\n${text}${text.endsWith('\n') ? '' : '\n'}${fence}`;
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

function integer(node, name, fallback) {
  const value = attr(node, name) ?? '';
  return /^-?\d+$/.test(value) ? Number(value) : fallback;
}

function list(node) {
  const items = children(node).filter((n) => n.tagName === 'li' && !omittedNode(n));
  const reversed = attr(node, 'reversed') !== undefined;
  let number = integer(node, 'start', reversed ? items.length : 1);
  return items
    .map((item) => {
      number = integer(item, 'value', number);
      const marker = node.tagName === 'ul' ? '- ' : `${number}. `;
      number += reversed ? -1 : 1;
      const text = flow(children(item)).join('\n');
      return text && marker + text.replaceAll('\n', '\n' + ' '.repeat(marker.length));
    })
    .filter(Boolean)
    .join('\n');
}

function table(node) {
  const lines = [];
  let firstRow = true;
  function visit(part) {
    if (omittedNode(part)) return;
    if (part.tagName === 'caption') {
      lines.push(...flow(children(part)), '');
    } else if (part.tagName === 'tr') {
      const cells = children(part).filter((n) => ['td', 'th'].includes(n.tagName) && !omittedNode(n));
      if (!cells.length) return;
      const values = cells.flatMap((cell) => {
        const text = flow(children(cell)).join(' ').replaceAll('\n', ' ').replaceAll('|', '\\|');
        const span = Math.max(1, Math.min(1000, integer(cell, 'colspan', 1)));
        return [text, ...Array(span - 1).fill('')];
      });
      lines.push(`| ${values.join(' | ')} |`);
      if (firstRow && cells.every((cell) => cell.tagName === 'th'))
        lines.push(`| ${values.map(() => '---').join(' | ')} |`);
      firstRow = false;
    } else if (['thead', 'tbody', 'tfoot'].includes(part.tagName)) {
      children(part).forEach(visit);
    }
  }
  children(node).forEach(visit);
  return lines.join('\n').trim();
}

// Keep inline nodes in one text run: trimming each span separately would lose real
// spaces, and joining spans with a space would split words and detach punctuation.
function flow(nodes) {
  const parts = [];
  let run = '';
  function flush() {
    const text = run
      .replace(/ +/g, ' ')
      .replace(/ *\n */g, '\n')
      .trim();
    if (text) parts.push(text);
    run = '';
  }
  function visit(node) {
    if (omittedNode(node)) return;
    const tag = node.tagName;
    if (node.nodeName === '#text') run += collapse(node.value);
    else if (tag === 'br') run += '\n';
    else if (tag === 'code') run += code(node, false);
    else if (tag === 'img') run += attr(node, 'alt') ?? '';
    else if (/^h[1-6]$/.test(tag)) {
      flush();
      const text = flow(children(node)).join(' ');
      if (text) parts.push(`${'#'.repeat(Number(tag[1]))} ${text}`);
    } else if (tag === 'ul' || tag === 'ol' || tag === 'pre' || tag === 'table') {
      flush();
      const text = tag === 'pre' ? code(node, true) : tag === 'table' ? table(node) : list(node);
      if (text) parts.push(text);
    } else {
      const block = blocks.has(tag);
      if (block) flush();
      children(node).forEach(visit);
      if (block) flush();
    }
  }
  nodes.forEach(visit);
  flush();
  return parts;
}

function find(node, predicate, skip = () => false) {
  if (skip(node)) return;
  if (predicate(node)) return node;
  for (const child of children(node)) {
    const found = find(child, predicate, skip);
    if (found) return found;
  }
}

export function extractMain(html) {
  const document = parse(html);
  const noindex = find(document, (node) => {
    if (node.tagName !== 'meta' || attr(node, 'name')?.trim().toLowerCase() !== 'robots') return false;
    return (attr(node, 'content') ?? '')
      .toLowerCase()
      .split(/[\s,]+/)
      .some((t) => t === 'noindex' || t === 'none');
  });
  if (noindex) return null;
  const main = find(document, (node) => node.tagName === 'main', omittedNode);
  return main ? flow(children(main)).join('\n\n') : '';
}

export function generateFullText(dist) {
  const routes = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === 'index.html')
    .map((entry) => {
      const dir = relative(dist, entry.parentPath).split(sep).filter(Boolean).join('/');
      return dir ? `/${dir}/` : '/';
    })
    .sort();
  const pages = [];
  for (const route of routes) {
    const text = extractMain(readFileSync(join(dist, route, 'index.html'), 'utf8'));
    if (text === null) continue;
    if (!text) throw new Error(`Missing readable <main> content at ${route}`);
    pages.push(`# Page: ${route}\n\n${text}`);
    writeFileSync(join(dist, route, 'index.html.md'), text + '\n', 'utf8');
  }
  if (!pages.length) throw new Error('No indexable pages in the build output.');
  writeFileSync(join(dist, 'llms-full.txt'), pages.join('\n\n---\n\n') + '\n', 'utf8');
  return pages.length;
}

if (import.meta.main) {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  console.log(`Wrote ${generateFullText(dist)} pages to dist/llms-full.txt.`);
}
