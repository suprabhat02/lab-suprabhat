import type { Example } from '../examples/types';

export const EXAMPLES: readonly Example[] = [
  {
    id: 'label-in-name',
    label: 'aria-label that hides the visible text',
    input: `<button aria-label="Submit form">Send</button>`,
  },
  {
    id: 'labelledby-wins',
    label: 'aria-labelledby beats the label element',
    input: `<p id="shipping">Shipping address</p>
<label for="street">Street</label>
<input id="street" type="text" aria-labelledby="shipping">`,
    element: 0,
  },
  {
    id: 'placeholder',
    label: 'Placeholder used as the only label',
    input: `<input type="email" placeholder="Email address">`,
  },
  {
    id: 'broken-reference',
    label: 'aria-labelledby pointing at a missing ID',
    input: `<span id="search-label">Search the docs</span>
<input type="search" aria-labelledby="serch-label">`,
  },
];
