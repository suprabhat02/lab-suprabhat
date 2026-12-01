// Only these test-owned fragments are rendered by the browser oracle.
export type Effect =
  | 'show-popover'
  | 'hide-popover'
  | 'toggle-popover'
  | 'show-modal'
  | 'close'
  | 'request-close'
  | 'event'
  | 'none';
export type State = 'plain' | 'closed' | 'popover' | 'modal' | 'nonmodal';
type Method = 'commandfor' | 'popovertarget' | 'interestfor';
export interface Activation {
  kind: 'activate';
  method: Method;
  effect: Effect;
  id: string;
  probe?: string;
  hoverImage?: string;
  point?: true;
  name?: string;
  formEvent?: 'submit' | 'reset' | 'neither';
  cancel?: 'cancel' | 'command';
  chromiumInvalidCommandFallback?: true;
}
interface Dismissal {
  kind: 'dismiss';
  via: 'outside' | 'escape' | 'inside';
  states: Record<string, State>;
}
type Step = Activation | Dismissal;
export interface Fixture {
  title: string;
  html: string;
  steps: readonly Step[];
  dormant?: readonly string[];
  finding?: readonly [string, 'warning' | 'info' | 'error'];
}

type Options = Omit<Partial<Activation>, 'kind' | 'effect' | 'method'>;
const activate = (method: Method, effect: Effect, options?: Options): Activation => ({
  kind: 'activate',
  method,
  effect,
  id: 'go',
  ...options,
});
const pop = (effect: Effect = 'toggle-popover', options?: Options) =>
  activate('popovertarget', effect, options);
const cmd = (effect: Effect, options?: Options) => activate('commandfor', effect, options);
const interest = (effect: Effect, options?: Options) => activate('interestfor', effect, options);
const dismiss = (via: Dismissal['via'], states: Dismissal['states']): Dismissal => ({
  kind: 'dismiss',
  via,
  states,
});
const example = (title: string, html: string, ...steps: Step[]): Fixture => ({ title, html, steps });
const button = (attrs: string, id = 'go', name = 'Activate') =>
  `<button id="${id}" ${attrs}>${name}</button>`;
const panel = (attrs = 'popover', text = 'Panel') => `<div data-probe id="p" ${attrs}>${text}</div>`;
const plain = '<div id="target" data-probe>Not a popover or dialog</div>';
const popButton = (action: string, id = 'go') =>
  button(`popovertarget="p" popovertargetaction="${action}"`, id);
const commandButton = (action: string, target: string, id = 'go') =>
  button(`commandfor="${target}" command="${action}"`, id);
const toggle = button('popovertarget="p"');
const openDialog = commandButton('show-modal', 'd');
const dialog = (attrs = '', contents = 'Dialog') => `<dialog id="d" data-probe ${attrs}>${contents}</dialog>`;

export const FIXTURES: readonly Fixture[] = [
  example('empty popover state and absent action toggle both ways', toggle + panel(), pop(), pop()),
  example('unknown popover action toggles', popButton('launch') + panel(), pop(), pop()),
  example(
    'show action is case insensitive and idempotent',
    popButton('ShOw') + panel(),
    pop('show-popover'),
    pop('show-popover'),
  ),
  example(
    'hide action is idempotent',
    popButton('show', 'start') + popButton('hide') + panel('popover=manual'),
    pop('show-popover', { id: 'start' }),
    pop('hide-popover'),
    pop('hide-popover'),
  ),
  ...(
    [
      ['explicit auto', 'AuTo', 'closed'],
      ['hint', 'HiNt', 'closed'],
      ['manual', 'MaNuAl', 'popover'],
      ['invalid resolves to manual', 'floating', 'popover'],
    ] as const
  ).map(([label, mode, state]) =>
    example(
      `${label}: outside dismissal`,
      toggle + panel(`popover="${mode}"`),
      pop(),
      dismiss('outside', { p: state }),
    ),
  ),
  example('missing popover attribute prevents opening', toggle + panel(''), pop('none')),
  ...(['button', 'submit', 'reset', 'image'] as const).map((type) =>
    example(
      `input type=${type} without a form owner`,
      `<input id="go" type="${type}" value="Activate" alt="Activate" popovertarget="p">` + panel(),
      pop(),
    ),
  ),
  example('text input cannot invoke a popover', '<input id="go" popovertarget="p">' + panel(), pop('none')),
  example(
    'non-control cannot invoke a popover',
    '<div id="go" popovertarget="p">Activate</div>' + panel(),
    pop('none'),
  ),
  example(
    'disabled button receives a real pointer attempt',
    button('disabled popovertarget="p"') + panel(),
    pop('none', { point: true }),
  ),
  example(
    'aria-disabled alone does not disable native activation',
    button('aria-disabled="true" popovertarget="p"') + panel(),
    pop('toggle-popover', { point: true }),
  ),
  example(
    'inert ancestor blocks pointer activation',
    `<section inert>${toggle}</section>` + panel(),
    pop('none', { point: true }),
  ),
  example(
    'disabled fieldset excludes controls outside its first legend',
    `<fieldset disabled><legend>Group</legend><legend>${toggle}</legend></fieldset>` + panel(),
    pop('none', { point: true }),
  ),
  example(
    'first legend of disabled fieldset permits activation',
    `<fieldset disabled><legend>${toggle}</legend></fieldset>` + panel(),
    pop(),
  ),
  example(
    'implicit submit takes precedence over popover',
    `<form>${toggle}</form>` + panel(),
    pop('none', { formEvent: 'submit' }),
  ),
  example(
    'explicit submit with external form owner',
    '<form id="f"></form>' + button('type="submit" form="f" popovertarget="p"') + panel(),
    pop('none', { formEvent: 'submit' }),
  ),
  example(
    'external input reset takes precedence over popover',
    '<form id="f"></form><input id="go" type="reset" form="f" popovertarget="p">' + panel(),
    pop('none', { formEvent: 'reset' }),
  ),
  example(
    'explicit reset with a command still resets its form',
    `<form>${button('type="reset" commandfor="p" command="show-popover"')}</form>` + panel(),
    cmd('none', { formEvent: 'reset' }),
  ),
  example(
    'auto button with a command and form owner does not submit or invoke',
    `<form>${commandButton('show-popover', 'p')}</form>` + panel(),
    cmd('none', { formEvent: 'neither' }),
  ),
  example(
    'type=button opts out of form submission',
    `<form>${button('type="button" commandfor="p" command="show-popover"')}</form>` + panel(),
    cmd('show-popover', { formEvent: 'neither' }),
  ),
  example(
    'missing explicit form owner overrides ancestor form',
    `<form>${button('form="absent" popovertarget="p"')}</form>` + panel(),
    pop('toggle-popover', { formEvent: 'neither' }),
  ),
  example(
    'command show and hide',
    commandButton('SHOW-POPOVER', 'p', 'start') +
      commandButton('hide-popover', 'p') +
      panel('popover=manual'),
    cmd('show-popover', { id: 'start' }),
    cmd('hide-popover'),
  ),
  example(
    'command toggle twice',
    commandButton('toggle-popover', 'p') + panel(),
    cmd('toggle-popover'),
    cmd('toggle-popover'),
  ),
  example(
    'custom command dispatches without a built-in effect',
    commandButton('--inspect', 'target') + plain,
    cmd('event'),
  ),
  example(
    'show-popover command on a plain HTML element still dispatches',
    commandButton('show-popover', 'target') + plain,
    cmd('event'),
  ),
  example('show-modal command requires a dialog', commandButton('show-modal', 'target') + plain, cmd('none')),
  example(
    'input type=button cannot dispatch a declarative command',
    '<input id="go" type="button" value="Activate" commandfor="p" command="show-popover">' + panel(),
    cmd('none'),
  ),
  example('unknown command alone cannot dispatch', commandButton('inspect', 'target') + plain, cmd('none')),
  example(
    'command canceled by a listener has no default action',
    commandButton('show-popover', 'p') + panel(),
    cmd('show-popover', { cancel: 'command' }),
    cmd('show-popover'),
  ),
  example(
    'resolved command wins over a distinct popover target',
    button('commandfor="d" command="show-modal" popovertarget="p"') + panel() + dialog(),
    cmd('show-modal'),
  ),
  example(
    'unresolved command target falls back to popovertarget',
    button('commandfor="absent" command="show-modal" popovertarget="p"') + panel(),
    pop(),
  ),
  ...(['', 'command="invalid"'] as const).map((attr) =>
    example(
      `resolved target with ${attr || 'missing command'} suppresses popovertarget per standard`,
      button(`commandfor="target" ${attr} popovertarget="p"`) + plain + panel(),
      cmd('none', { chromiumInvalidCommandFallback: true }),
    ),
  ),
  example(
    'close command closes an open nonmodal dialog',
    commandButton('close', 'd') + dialog('open'),
    cmd('close'),
  ),
  example(
    'show-modal does not promote an already-open nonmodal dialog',
    openDialog + dialog('open'),
    cmd('show-modal'),
  ),
  example(
    'show-modal creates a modal that a close command closes',
    openDialog + dialog('', commandButton('close', 'd', 'stop')),
    cmd('show-modal'),
    cmd('close', { id: 'stop' }),
  ),
  example(
    'request-close works despite closedby=none, unless cancel is prevented',
    openDialog + dialog('closedby="none"', commandButton('request-close', 'd', 'stop')),
    cmd('show-modal'),
    cmd('request-close', { id: 'stop', cancel: 'cancel' }),
    cmd('request-close', { id: 'stop' }),
  ),
  ...(
    [
      ['any', 'outside', 'closed'],
      ['closerequest', 'outside', 'modal'],
      ['closerequest', 'escape', 'closed'],
      ['none', 'escape', 'modal'],
      ['', 'escape', 'closed'],
      ['unknown', 'outside', 'modal'],
    ] as const
  ).map(([mode, via, state]) =>
    example(
      `modal closedby=${mode || '(absent)'}: ${via}`,
      openDialog + dialog(mode ? `closedby="${mode}"` : ''),
      cmd('show-modal'),
      dismiss(via, { d: state }),
    ),
  ),
  example(
    'nonmodal dialog with auto closedby ignores Escape',
    toggle + panel('popover=manual') + dialog('open'),
    pop(),
    dismiss('escape', { d: 'nonmodal', p: 'popover' }),
  ),
  example('ID resolution does not trim whitespace', button('popovertarget=" p "') + panel(), pop('none')),
  example('ID resolution is case sensitive', button('popovertarget="P"') + panel(), pop('none')),
  example(
    'first duplicate may be ineligible; later valid target must stay closed',
    toggle + '<div data-probe="first" id="p">First</div>' + panel(),
    pop('none'),
  ),
  example(
    'first duplicate opens without touching later target',
    toggle + '<div data-probe="first" id="p" popover>First</div>' + panel(),
    pop('toggle-popover', { probe: 'first' }),
  ),
  {
    ...example(
      'ordinary template before live target does not shadow it',
      `<template>${button('popovertarget="p"', 'dormant')}<div id="p">Inert target</div></template>` +
        toggle +
        panel(),
      pop(),
    ),
    dormant: ['dormant'],
  },
  {
    ...example(
      'target only in ordinary template cannot open',
      toggle + `<template>${panel()}</template>`,
      pop('none'),
    ),
    finding: ['template-target', 'error'],
  },
  {
    ...example(
      'a popover without a detected opener is informational',
      toggle + panel() + '<aside data-probe id="orphan" popover>Orphan</aside>',
      pop(),
    ),
    finding: ['no-opener', 'info'],
  },
  example(
    'declarative shadow root chooses its local ID, not earlier light DOM',
    '<div id="p" data-probe="light">Light DOM</div>' +
      `<section><template shadowrootmode="open">${toggle}${panel()}</template></section>`,
    pop(),
  ),
  example(
    'light DOM invoker cannot reach a shadow target',
    toggle + `<div><template shadowrootmode="open">${panel()}</template></div>`,
    pop('none'),
  ),
  example(
    'shadow invoker cannot reach its host tree target',
    panel() + `<div><template shadowrootmode="open">${toggle}</template></div>`,
    pop('none'),
  ),
  {
    ...example(
      'an unnamed toggle still opens the popover',
      button('popovertarget="p"', 'go', '') + panel(),
      pop('toggle-popover', { name: '' }),
    ),
    finding: ['missing-name', 'error'],
  },
  {
    ...example(
      'labelledby names a toggle independently of fixed aria-expanded',
      '<span id="label">Account menu</span>' +
        button('aria-labelledby="label" aria-expanded="false" popovertarget="p"') +
        panel(),
      pop('toggle-popover', { name: 'Account menu' }),
      pop('toggle-popover', { name: 'Account menu' }),
    ),
    finding: ['static-expanded', 'warning'],
  },
  example(
    'aria-controls alone does not supply a valid popover target',
    button('aria-controls="p" aria-haspopup="dialog" popovertarget="missing"') + panel(),
    pop('none'),
  ),
  example(
    'target descendant of invoker opens',
    button('popovertarget="p"', 'go', 'Show<span id="p" data-probe popover>Contents</span>'),
    pop(),
  ),
  example(
    'hide button inside target can close its accessibility ancestor',
    popButton('show', 'start') + panel('popover', popButton('hide')),
    pop('show-popover', { id: 'start' }),
    pop('hide-popover'),
  ),
  ...(['contained', 'invoker-linked'] as const).map((relation) => {
    const child = '<div id="child" data-probe popover>Child</div>';
    const inside = '<span id="inside">Inside parent</span>' + button('popovertarget="child"', 'child-go');
    return example(
      `nested light-dismiss: ${relation} child`,
      toggle +
        panel('popover', inside + (relation === 'contained' ? child : '')) +
        (relation === 'invoker-linked' ? child : ''),
      pop(),
      pop('toggle-popover', { id: 'child-go' }),
      dismiss('inside', { p: 'popover', child: 'closed' }),
      dismiss('outside', { p: 'closed', child: 'closed' }),
    );
  }),
  example(
    'button interest in hint popover',
    button('interestfor="p"') + panel('popover=hint'),
    interest('show-popover'),
  ),
  example(
    'one button independently invokes a hover event and click command',
    button('interestfor="target" commandfor="d" command="show-modal"') + plain + dialog(),
    interest('event'),
    cmd('show-modal'),
  ),
  example(
    'link interest in non-popover dispatches an event',
    '<a href="#target" id="go" interestfor="target">More</a>' + plain,
    interest('event'),
  ),
  example(
    'image map area interest opens its hint',
    `<img id="map-image" width="80" height="60" alt="Map" usemap="#zones" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2780%27 height=%2760%27/%3E">
     <map name="zones"><area id="go" shape="rect" coords="0,0,80,60" alt="More" href="#p" interestfor="p"></map>` +
      panel('popover=hint'),
    interest('show-popover', { hoverImage: 'map-image' }),
  ),
];
