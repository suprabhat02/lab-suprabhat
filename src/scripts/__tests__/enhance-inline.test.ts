// @vitest-environment jsdom
// jsdom has no `inert` reflection, so these read the property the script writes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The exact bytes BaseLayout inlines.
import source from '../enhance-inline.js?raw';

type Listener = () => void;
interface FakeQuery {
  matches: boolean;
  listeners: Listener[];
  addEventListener: (type: string, fn: Listener) => void;
}

let queries: Record<string, FakeQuery>;
let frames: FrameRequestCallback[];

function query(media: string): FakeQuery {
  queries[media] ??= {
    matches: false,
    listeners: [],
    addEventListener(_type, fn) {
      this.listeners.push(fn);
    },
  };
  return queries[media];
}

const WIDE = '(min-width: 80rem)';
const FINE = '(hover: hover) and (pointer: fine)';
const REDUCE = '(prefers-reduced-motion: reduce)';

/**
 * jsdom has no Popover API: emulate the state, beforetoggle (sync) and toggle (after). Since jsdom 31
 * its default stylesheet hides every [popover] and nothing inside can take focus, so an open sheet
 * is also shown, as a browser renders an open popover.
 */
function popoverize(el: HTMLElement) {
  let open = false;
  const fire = (newState: 'open' | 'closed') => {
    el.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState }));
    open = newState === 'open';
    el.style.display = open ? 'block' : '';
    el.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
  };
  const matches = el.matches.bind(el);
  Object.assign(el, {
    showPopover: () => fire('open'),
    hidePopover: () => fire('closed'),
    matches: (selector: string) => (selector === ':popover-open' ? open : matches(selector)),
  });
}

function mount(html: string) {
  document.body.innerHTML = html;
  const sheet = document.querySelector<HTMLElement>('[data-nav-sheet]');
  if (sheet) popoverize(sheet);
  new Function(source)();
}

const PAGE = `
  <a class="skip-link" href="#main">Skip</a>
  <div class="page-shell">
    <div class="page-column">
      <header><div class="site-header-inner">
        <a class="brand" href="/">lab</a>
        <div data-nav-sheet popover>
          <nav class="site-nav"><a href="/a/">A</a><a href="/b/">B</a></nav>
        </div>
        <button class="menu-button">Menu</button>
      </div></header>
      <main class="site-main"><ul data-spotlight><li class="tool-item"><a href="/x/">X</a></li></ul></main>
      <footer class="site-footer"></footer>
    </div>
  </div>`;

beforeEach(() => {
  queries = {};
  frames = [];
  vi.stubGlobal('matchMedia', (media: string) => query(media));
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn));
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const sheet = () =>
  document.querySelector('[data-nav-sheet]') as HTMLElement & { showPopover(): void; hidePopover(): void };
const el = (selector: string) => document.querySelector(selector) as HTMLElement;

describe('navigation sheet', () => {
  it('makes everything outside the open sheet inert and focuses the first link', () => {
    mount(PAGE);
    sheet().showPopover();
    for (const selector of ['.skip-link', '.brand', '.menu-button', '.site-main', '.site-footer']) {
      expect(el(selector).inert, selector).toBe(true);
    }
    expect(el('.page-shell').inert).toBeFalsy();
    expect(sheet().inert).toBeFalsy();
    expect(document.activeElement).toBe(el('.site-nav a'));
  });

  it('removes inert before closing, so focus can return to the menu button', () => {
    mount(PAGE);
    sheet().showPopover();
    let inertAtBeforeToggle: boolean | undefined;
    sheet().addEventListener('beforetoggle', () => (inertAtBeforeToggle = el('.menu-button').inert));
    sheet().hidePopover();
    expect(inertAtBeforeToggle).toBe(false);
    for (const node of document.querySelectorAll<HTMLElement>('body *')) expect(node.inert).toBeFalsy();
  });

  it('leaves elements that were already inert alone', () => {
    mount(PAGE);
    el('.site-footer').inert = true;
    sheet().showPopover();
    sheet().hidePopover();
    expect(el('.site-footer').inert).toBe(true);
  });

  it('closes the sheet when the viewport reaches the desktop breakpoint', () => {
    mount(PAGE);
    sheet().showPopover();
    query(WIDE).matches = true;
    query(WIDE).listeners.forEach((fn) => fn());
    expect(sheet().matches(':popover-open')).toBe(false);
    expect(el('.site-main').inert).toBe(false);
  });

  it('does nothing without a nav sheet', () => {
    expect(() => mount('<main class="site-main"></main>')).not.toThrow();
    expect(query(WIDE).listeners).toHaveLength(0);
  });
});

describe('card spotlight', () => {
  const card = () => el('.tool-item');
  const move = (x: number, y: number) =>
    card().dispatchEvent(
      Object.assign(new Event('pointermove', { bubbles: true }), { clientX: x, clientY: y }),
    );

  beforeEach(() => {
    mount(PAGE);
    card().getBoundingClientRect = () => ({ left: 100, top: 40 }) as DOMRect;
  });

  it('writes the pointer position relative to the card, once per frame', () => {
    query(FINE).matches = true;
    move(130.4, 90.6);
    move(150, 95);
    expect(frames).toHaveLength(1);
    frames[0]?.(0);
    expect(card().style.getPropertyValue('--mx')).toBe('50px');
    expect(card().style.getPropertyValue('--my')).toBe('55px');
  });

  it('does nothing without a fine pointer', () => {
    move(130, 90);
    expect(frames).toHaveLength(0);
    expect(card().style.getPropertyValue('--mx')).toBe('');
  });

  it('does nothing with reduced motion', () => {
    query(FINE).matches = true;
    query(REDUCE).matches = true;
    move(130, 90);
    expect(frames).toHaveLength(0);
  });
});
