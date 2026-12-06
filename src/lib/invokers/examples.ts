import type { Example } from '../examples/types';

export const EXAMPLES: readonly Example[] = [
  {
    id: 'typo-target',
    label: 'Button pointing at a misspelled ID',
    input: `<button popovertarget="account-menu">Account</button>
<div id="acount-menu" popover>
  <a href="/profile">Profile</a>
  <a href="/logout">Log out</a>
</div>`,
  },
  {
    id: 'modal-dialog',
    label: 'Modal dialog opened and closed with commands',
    input: `<button commandfor="confirm" command="show-modal">Delete project</button>
<dialog id="confirm">
  <p>Delete this project for everyone?</p>
  <button commandfor="confirm" command="close">Cancel</button>
</dialog>`,
  },
  {
    id: 'manual-popover',
    label: 'Manual popover that outside clicks don’t close',
    input: `<button popovertarget="toast">Show message</button>
<div id="toast" popover="manual">
  Saved.
  <button popovertarget="toast" popovertargetaction="hide">Dismiss</button>
</div>`,
  },
  {
    id: 'orphan-popover',
    label: 'Popover nothing opens',
    input: `<button>Help</button>
<div id="help" popover>
  <p>Press Esc to close.</p>
</div>`,
  },
];
