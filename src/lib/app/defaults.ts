import type { AppInputs, ShareState } from '../cascade/share';

export interface HeroPair {
  /** The chip label; backticks mark code. */
  readonly label: string;
  readonly selectors: readonly [string, string];
}

/**
 * The home hero's pair picker. Each label's claim is checked against the engine in
 * src/lib/__tests__/hero-pairs.test.ts. The first pair is also the Specificity card preview.
 */
export const HERO_PAIRS = [
  { label: 'IDs vs classes', selectors: ['#nav .link', 'nav ul li a:hover'] },
  { label: '`:where()` adds nothing', selectors: [':where(#nav) .link', 'nav .link'] },
  { label: '`:is()` takes its strongest', selectors: [':is(#nav, .menu) a', '.menu .link a'] },
] as const satisfies readonly [HeroPair, ...HeroPair[]];

/** Selector Playground's starting selector, also split into parts by its card preview. */
export const PLAYGROUND_SELECTOR = '#nav .link:hover > a::before';

export const DEFAULT_INPUTS: AppInputs = {
  selectors: ['#nav a', '.menu .link:hover'],
  nesting: `.card, #promo {
  & .title {
    color: navy;
  }
  &:hover {
    outline: 2px solid;
  }
  @media (width > 40em) {
    padding: 2rem;
  }
}`,
  cascade: {
    property: 'color',
    layerOrder: ['base', 'components'],
    rows: [
      {
        selector: '#hero .title',
        value: 'navy',
        important: false,
        inline: false,
        layer: 'components',
        scope: null,
        order: 1,
      },
      {
        selector: 'h1',
        value: 'crimson',
        important: false,
        inline: false,
        layer: null,
        scope: null,
        order: 2,
      },
      {
        selector: '.title',
        value: 'teal',
        important: false,
        inline: false,
        layer: 'base',
        scope: null,
        order: 3,
      },
    ],
  },
};

export const DEFAULT_STATE: ShareState = { v: 1, mode: 'anatomy', inputs: DEFAULT_INPUTS };
