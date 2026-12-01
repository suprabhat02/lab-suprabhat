import { err, ok, type Result } from '../cascade/types';
import { mapWiring, type Analysis } from './checks';
import { indexMarkup, WorkLimit } from './wiring';
import { MAX_MARKUP_BYTES, validateMarkup } from './share';

export type { Analysis, Row, Target, Finding } from './checks';

export const DEFAULT_HTML = `<button popovertarget="notes" aria-expanded="false">Notes</button>
<aside id="notes" popover>
  Saved notes
  <button popovertarget="tip">More</button>
  <span id="tip" popover="hint">A nested hint</span>
</aside>
<button interestfor="tip" commandfor="confirm" command="show-modal">Review</button>
<dialog id="confirm" closedby="outside">
  <button commandfor="confirm" command="request-close">Cancel</button>
</dialog>
<button popovertarget="missing">Missing target</button>
<div id="copy">First match</div><div id="copy" popover>Second match</div>
<button popovertarget="copy">Copies</button>
<template><aside id="draft" popover>Draft</aside></template>
<button popovertarget="draft">Draft</button>
<div><template shadowrootmode="open"><aside id="private" popover>Private notes</aside></template></div>
<button popovertarget="private">Private notes</button>
<a href="#notes" popovertarget="notes">Jump to notes</a>
<button commandfor="notes" popovertarget="tip">Two targets</button>
<button commandfor="notes" command="open">Unknown command</button>
<button commandfor="notes" command="show-modal">Wrong target type</button>
<form><button popovertarget="notes">Submit</button></form>
<button disabled popovertarget="notes">Unavailable</button>
<div inert><button popovertarget="notes">Inactive</button></div>
<button popovertarget="notes"></button>
<aside popover="sticky">No detected opener</aside>`;

export function analyze(html: string): Result<Analysis> {
  // A UTF-16 code unit takes at least one UTF-8 byte; reject enormous input without encoding it.
  if (html.length > MAX_MARKUP_BYTES)
    return err('HTML is limited to 4 KB. Shorten the markup and try again.');
  const valid = validateMarkup(html);
  if (!valid.ok) return valid;
  if (!html.trim()) return err('Paste HTML to see how its invokers are wired.');
  try {
    return ok(mapWiring(indexMarkup(html)));
  } catch (error) {
    return err(
      error instanceof WorkLimit
        ? error.message
        : 'This fragment could not be analyzed. Try a smaller, simpler example.',
    );
  }
}
