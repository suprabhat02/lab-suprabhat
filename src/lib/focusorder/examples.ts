import type { Example } from '../examples/types';

export const EXAMPLES: readonly Example[] = [
  {
    id: 'positive-tabindex',
    label: 'Positive tabindex jumps the queue',
    input: `<nav>
  <a href="/">Home</a>
  <a href="/pricing">Pricing</a>
</nav>
<form>
  <input type="search" aria-label="Search" tabindex="1">
  <button>Search</button>
</form>`,
  },
  {
    id: 'icon-button',
    label: 'Icon button with no name',
    input: `<button class="close">
  <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2 2l12 12M14 2L2 14"/></svg>
</button>
<button>Save</button>`,
  },
  {
    id: 'clickable-div',
    label: 'Clickable div with tabindex',
    input: `<div class="card" tabindex="0">Open settings</div>
<a href="/help">Help</a>`,
  },
  {
    id: 'hidden-link',
    label: 'Focusable link inside aria-hidden',
    input: `<div class="carousel-slide" aria-hidden="true">
  <h2>Spring sale</h2>
  <a href="/sale">Shop now</a>
</div>
<button>Next slide</button>`,
  },
];
