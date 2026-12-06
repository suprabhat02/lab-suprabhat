import type { Example } from '../examples/types';

export const EXAMPLES: readonly Example[] = [
  {
    id: 'important-race',
    label: 'An !important arms race',
    input: `.button { background: navy; }
.header .button { background: teal !important; }
#checkout .button { background: green !important; }
.button.is-danger { background: crimson !important; }`,
  },
  {
    id: 'id-heavy',
    label: 'ID selectors that are hard to override',
    input: `#sidebar ul li a { color: #333; }
#sidebar ul li a:hover { color: #000; }
.nav-link { color: blue; }
.nav-link.is-active { color: purple; }`,
  },
  {
    id: 'layers',
    label: 'Cascade layers taming a framework',
    input: `@layer reset, framework, components;
@layer framework {
  .btn.btn-primary { background: #0d6efd; }
}
@layer components {
  .btn { background: rebeccapurple; }
}`,
  },
  {
    id: 'duplicates',
    label: 'The same selector written twice',
    input: `.card { padding: 1rem; }
.card-title { font-size: 1.25rem; }
.card { border-radius: 8px; }
main article section div.card-body p span { color: gray; }`,
  },
];
