import type { Example } from '../examples/types';

/** Duel examples: `input` holds one selector per line, in duel order. */
export const EXAMPLES: readonly Example[] = [
  {
    id: 'id-beats-classes',
    label: 'One ID beats any number of classes',
    input: `.page .main .card .title .link\n#promo a`,
  },
  {
    id: 'where-zero',
    label: ':where() keeps a default easy to override',
    input: `:where(.button)\nbutton`,
  },
  {
    id: 'is-heaviest',
    label: ':is() takes its heaviest argument',
    input: `:is(#nav, .menu) a\n.menu .item a`,
  },
  {
    id: 'tie-order',
    label: 'A tie goes to the rule written later',
    input: `.card .title\n.title.large`,
  },
];

export const exampleSelectors = (example: Example): string[] => example.input.split('\n');
