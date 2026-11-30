import { skipOpaque, splitTopLevel } from './scan';
import { err, ok } from './types';
import type { Result } from './types';

export const MAX_NESTING_LENGTH = 2000;
// Bound both retained selector text and replacement work across sibling and nested rules.
export const MAX_EXPANDED_CHARACTERS = 50_000;
export const MAX_NESTING_SUBSTITUTIONS = 1024;

export class ExpansionLimit extends Error {}

export class NestingBudget {
  private characters = 0;
  private substitutions = 0;

  reserve(characters: number, substitutions: number): void {
    if (this.characters + characters > MAX_EXPANDED_CHARACTERS)
      throw new ExpansionLimit(
        'This nesting expands to more than 50,000 characters of selectors. Use fewer & per rule or fewer levels.',
      );
    if (this.substitutions + substitutions > MAX_NESTING_SUBSTITUTIONS)
      throw new ExpansionLimit(
        'This nesting needs more than 1,024 substitutions. Use fewer & per rule or fewer levels.',
      );
    this.characters += characters;
    this.substitutions += substitutions;
  }
}

export interface ExpandedRule {
  /** The nested selector as written. */
  readonly source: string;
  /** Each complex selector after `&` has been expanded. */
  readonly selectors: ReadonlyArray<string>;
  /** `selectors` joined into one selector list. */
  readonly selector: string;
  /** 0 for top-level rules. */
  readonly depth: number;
  /** Enclosing conditional at-rules, outermost first, e.g. `@media (width > 40em)`. */
  readonly atRules: ReadonlyArray<string>;
  /** The rule's own declarations, e.g. `color: red; margin: 0`. */
  readonly declarations: string;
}

export interface NestingOutput {
  readonly rules: ReadonlyArray<ExpandedRule>;
  readonly notes: ReadonlyArray<string>;
}

const COMBINATOR = /^[>+~]/;
const BREAK_BEFORE = /[\s>+~(,]/;

function hasTopLevelCombinator(selector: string): boolean {
  const trimmed = selector.trim();
  let depth = 0;
  let i = 0;
  while (i < trimmed.length) {
    const skipped = skipOpaque(trimmed, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    const ch = trimmed[i] ?? '';
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && (/\s/.test(ch) || COMBINATOR.test(ch))) return true;
    i++;
  }
  return false;
}

/** Offsets of each `&` that is a real nesting selector (not inside a string or escape). */
function nestingOffsets(selector: string): number[] {
  const found: number[] = [];
  let i = 0;
  while (i < selector.length) {
    const skipped = skipOpaque(selector, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    if (selector[i] === '&') found.push(i);
    i++;
  }
  return found;
}

/**
 * Expands one nested selector against its parent selector list.
 * A parent list becomes `:is(<list>)`; a single parent is substituted directly when that is equivalent.
 */
export function expandSelector(
  parents: ReadonlyArray<string>,
  child: string,
  budget = new NestingBudget(),
): string[] {
  const single = parents.length === 1 ? (parents[0] ?? '').trim() : null;
  const wrappedLength =
    5 + (single?.length ?? parents.reduce((n, p) => n + p.length, 0) + 2 * Math.max(0, parents.length - 1));
  let wrapped: string | undefined;
  const wrappedParent = () => (wrapped ??= `:is(${single ?? parents.join(', ')})`);
  let complex: boolean | undefined;
  const startsWithType = single !== null && /^[a-zA-Z_*|\\-]/.test(single);
  return splitTopLevel(child).map(({ start, end }, index) => {
    const item = child.slice(start, end).trim();
    const offsets = nestingOffsets(item);
    const separator = index === 0 ? 0 : 2;
    if (offsets.length === 0) {
      budget.reserve(separator + (single?.length ?? wrappedLength) + 1 + item.length, 1);
      return `${single ?? wrappedParent()} ${item}`;
    }
    const needsWrap = (at: number) =>
      single === null ||
      (at > 0 &&
        ((complex ??= hasTopLevelCombinator(single)) ||
          (startsWithType && !BREAK_BEFORE.test(item[at - 1] ?? ' '))));
    let length = separator + item.length - offsets.length;
    for (const at of offsets) length += needsWrap(at) ? wrappedLength : (single?.length ?? 0);
    budget.reserve(length, offsets.length);
    let out = '';
    let last = 0;
    for (const at of offsets) {
      const replacement = single === null || needsWrap(at) ? wrappedParent() : single;
      out += item.slice(last, at) + replacement;
      last = at + 1;
    }
    return out + item.slice(last);
  });
}

interface Sink {
  add(declaration: string): void;
}

interface Frame {
  readonly parents: ReadonlyArray<string> | null;
  readonly atRules: ReadonlyArray<string>;
  readonly depth: number;
  readonly sink: Sink | null;
}

const CONDITIONAL = /^@(media|supports|container|layer|scope|starting-style)\b/i;

/** Expands nested CSS into flat rules. Never throws. */
export function expandNesting(css: string, budget = new NestingBudget()): Result<NestingOutput> {
  try {
    return expandStylesheet(css, budget);
  } catch (error) {
    return err(
      error instanceof ExpansionLimit
        ? error.message
        : 'This nesting could not be expanded. Check the selectors or simplify the nesting.',
    );
  }
}

function expandStylesheet(css: string, budget: NestingBudget): Result<NestingOutput> {
  if (css.length > MAX_NESTING_LENGTH) {
    return err(
      `This CSS is ${css.length.toLocaleString('en')} characters long. The limit is 2,000; trim it and try again.`,
      MAX_NESTING_LENGTH,
    );
  }
  if (css.trim() === '') return err('Paste some nested CSS to expand it.');

  interface MutableRule {
    source: string;
    selectors: string[];
    depth: number;
    atRules: string[];
    declarations: string[];
  }
  const rules: MutableRule[] = [];
  const notes = new Set<string>();

  const ruleSink = (rule: MutableRule): Sink => ({ add: (d) => rule.declarations.push(d) });
  const lazySink = (make: () => MutableRule): Sink => {
    let rule: MutableRule | null = null;
    return {
      add(d) {
        rule ??= make();
        rule.declarations.push(d);
      },
    };
  };

  const stack: Frame[] = [{ parents: null, atRules: [], depth: 0, sink: null }];
  const opens: number[] = [];
  let i = 0;
  let from = 0;
  let depth = 0;

  const flushDeclaration = (end: number) => {
    const text = css
      .slice(from, end)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim();
    const frame = stack.at(-1);
    if (text && frame?.sink) frame.sink.add(text.replace(/\s+/g, ' '));
  };

  while (i < css.length) {
    const skipped = skipOpaque(css, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    const ch = css[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === ';') {
      flushDeclaration(i);
      from = i + 1;
    } else if (depth === 0 && ch === '{') {
      const prelude = css
        .slice(from, i)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim();
      const frame = stack.at(-1) ?? { parents: null, atRules: [], depth: 0, sink: null };
      if (prelude === '') return err(`A rule needs a selector before \`{\` at character ${i + 1}.`, i);

      if (prelude.startsWith('@')) {
        const atRules = [...frame.atRules, prelude.replace(/\s+/g, ' ')];
        if (frame.parents) {
          notes.add(
            'Nested `@media` and `@supports` blocks become separate rules, which can change the order of appearance compared with how the code reads.',
          );
        }
        const parents = frame.parents;
        const sink = parents
          ? lazySink(() => {
              // Declarations in a nested @media/@supports act like `& { … }`: one :is() of the parent list.
              const rule: MutableRule = {
                source: '&',
                selectors: expandSelector(parents, '&', budget),
                depth: frame.depth + 1,
                atRules,
                declarations: [],
              };
              rules.push(rule);
              return rule;
            })
          : null;
        if (!CONDITIONAL.test(prelude))
          notes.add(
            `\`${prelude.split(/\s/)[0] ?? prelude}\` isn't expanded; its contents are treated like a conditional block.`,
          );
        stack.push({ parents, atRules, depth: frame.depth, sink });
      } else {
        const ranges = splitTopLevel(prelude);
        if (ranges.some((r) => prelude.slice(r.start, r.end).trim() === '')) {
          return err(`The selector list before \`{\` at character ${i + 1} has an empty item.`, i);
        }
        let selectors: string[];
        if (frame.parents) {
          selectors = expandSelector(frame.parents, prelude, budget);
        } else {
          selectors = ranges.map((r) => prelude.slice(r.start, r.end).trim());
          selectors = selectors.map((s, index) => {
            const offsets = nestingOffsets(s);
            budget.reserve((index ? 2 : 0) + s.length + 5 * offsets.length, offsets.length);
            if (!offsets.length) return s;
            notes.add('`&` in a top-level rule means `:scope`, which matches the document root here.');
            let out = '';
            let last = 0;
            for (const at of offsets) {
              out += `${s.slice(last, at)}:scope`;
              last = at + 1;
            }
            return out + s.slice(last);
          });
        }
        const rule: MutableRule = {
          source: prelude.replace(/\s+/g, ' '),
          selectors,
          depth: frame.parents ? frame.depth + 1 : 0,
          atRules: [...frame.atRules],
          declarations: [],
        };
        rules.push(rule);
        stack.push({ parents: selectors, atRules: rule.atRules, depth: rule.depth, sink: ruleSink(rule) });
      }
      opens.push(i);
      from = i + 1;
    } else if (depth === 0 && ch === '}') {
      if (stack.length <= 1)
        return err(`Unexpected \`}\` at character ${i + 1}: there's no rule to close.`, i);
      flushDeclaration(i);
      stack.pop();
      opens.pop();
      from = i + 1;
    }
    i++;
  }

  const unclosed = opens.at(-1);
  if (unclosed !== undefined) {
    return err(`Missing \`}\`: the block opened at character ${unclosed + 1} is never closed.`, unclosed);
  }
  if (css.slice(from).trim() !== '' && rules.length === 0) {
    return err('No rules found. Write a selector followed by `{ … }`.');
  }
  if (rules.length === 0) return err('No rules found. Write a selector followed by `{ … }`.');

  return ok(
    Object.freeze({
      rules: Object.freeze(
        rules.map((r) =>
          Object.freeze({
            source: r.source,
            selectors: Object.freeze([...r.selectors]),
            selector: r.selectors.join(', '),
            depth: r.depth,
            atRules: Object.freeze([...r.atRules]),
            declarations: r.declarations.join('; '),
          }),
        ),
      ),
      notes: Object.freeze([...notes]),
    }),
  );
}
