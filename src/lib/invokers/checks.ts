import { roleOf } from '../accname/role';
import {
  eligible,
  formAction,
  isDialogCommand,
  isPopoverCommand,
  type Effect,
  type Index,
  type Method,
  type WireNode,
} from './wiring';

const HTML = 'https://html.spec.whatwg.org/multipage/';
const AAM = 'https://www.w3.org/TR/html-aam-1.0/#';
const sources = {
  popover: `${HTML}popover.html#attr-popover`,
  popovertarget: `${HTML}popover.html#the-popover-target-attributes`,
  commandfor: `${HTML}form-elements.html#attr-button-command`,
  validity: `${HTML}form-elements.html#is-valid-command-steps`,
  button: `${HTML}form-elements.html#the-button-element`,
  input: `${HTML}input.html#the-input-element`,
  interestfor: 'https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using_interest_invokers',
  scope: `${HTML}common-dom-interfaces.html#reflecting-content-attributes-in-idl-attributes`,
  id: `${HTML}dom.html#the-id-attribute`,
  template: `${HTML}scripting.html#template-contents`,
  disabled: `${HTML}form-control-infrastructure.html#attr-fe-disabled`,
  inert: `${HTML}interaction.html#inert-subtrees`,
  closedby: `${HTML}interactive-elements.html#attr-dialog-closedby`,
  name: 'https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html',
};

export interface Finding {
  code: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  fix: string;
  source: string;
}
export interface Row {
  source: string;
  invokerId: string;
  role: string;
  name: string;
  method: Method;
  target: string;
  action: string;
  effect: Effect;
  status: string;
  targetKey: string | null;
  accessibility: string;
}
export interface Target {
  key: string;
  label: string;
  mode: string;
  parent: string | null;
  dismiss: string;
}
export interface Analysis {
  rows: readonly Row[];
  findings: readonly Finding[];
  targets: readonly Target[];
  verdict: string;
}

type Report = (
  code: string,
  severity: Finding['severity'],
  node: WireNode,
  message: string,
  fix: string,
  source: string,
) => void;
const ref = (id: string) => JSON.stringify(id);

interface Link {
  method: Method;
  id: string;
  target: WireNode | null;
  issue: string | null;
}
function invokerIssue(node: WireNode, method: Method, attribute: string, report: Report): string | null {
  if (eligible(node, method)) return null;
  const issue = `${attribute} is not supported on this element or input type.`;
  report(
    'invalid-invoker',
    'error',
    node,
    issue,
    method === 'interestfor'
      ? 'Use a documented interest invoker: a button, anchor or area.'
      : method === 'commandfor'
        ? 'Use a button element for declarative commands.'
        : 'Use a button, or an input of type button, submit, reset or image.',
    sources[method],
  );
  return issue;
}

function linkFor(node: WireNode, method: Method, index: Index, report: Report): Link {
  const id = node.attributes[method] ?? '';
  const target = node.scope.ids.get(id) ?? null;
  let issue = invokerIssue(node, method, method, report);
  if (!target) {
    let message: string;
    if (index.templateIds.has(id) && !index.activeIds.has(id) && !node.scope.template) {
      message = `${method} target ${ref(id)} is in inert template content.`;
      report(
        'template-target',
        'error',
        node,
        message,
        'Instantiate the content and reference a target in the invoker’s tree.',
        sources.template,
      );
    } else if (index.activeIds.has(id) || index.templateIds.has(id)) {
      message = `${method} target ${ref(id)} is in a different tree scope.`;
      report(
        'different-scope',
        'error',
        node,
        message,
        'Put the invoker and target in the same document tree or shadow root.',
        sources.scope,
      );
    } else {
      message = `No ${method} target matches the exact ID ${ref(id)}.`;
      report(
        'missing-target',
        'error',
        node,
        message,
        'Use an existing, nonempty ID, matching its case and whitespace exactly.',
        sources.scope,
      );
    }
    issue ??= message;
  }
  return { method, id, target, issue };
}

function commandOf(node: WireNode): string {
  const raw = node.attributes['command'] ?? '';
  return raw.startsWith('--') ? raw : raw.toLowerCase();
}

function checkCommand(node: WireNode, target: WireNode | null, report: Report): string | null {
  const action = commandOf(node);
  const raw = node.attributes['command'];
  if (raw === undefined) {
    const message = 'The command is missing; a resolved commandfor has no native action.';
    report(
      'missing-command',
      'error',
      node,
      message,
      'Add a built-in command, or a --prefixed custom event command.',
      sources.commandfor,
    );
    return message;
  }
  if (!action.startsWith('--') && !isPopoverCommand(action) && !isDialogCommand(action)) {
    const message = `Unknown command ${ref(raw)}.`;
    report(
      'invalid-command',
      'error',
      node,
      message,
      'Use a built-in keyword. Custom command names must start with --.',
      sources.commandfor,
    );
    return message;
  }
  if (
    target &&
    ((isDialogCommand(action) && !target.dialog) || (isPopoverCommand(action) && !target.popover))
  ) {
    const message = isDialogCommand(action)
      ? `${action} requires a dialog.`
      : `${action} cannot change a target without a valid popover.`;
    report(
      'command-target',
      'error',
      node,
      message,
      isDialogCommand(action) ? 'Reference an HTML dialog.' : 'Reference an HTML element with popover.',
      sources.validity,
    );
    return message;
  }
  return null;
}

function mapping(method: Method, effect: Effect, ancestor: boolean): string {
  if (!isPopoverCommand(effect) || method === 'interestfor') return '';
  const expanded = ancestor
    ? 'No implicit expanded state if the target is an accessibility ancestor.'
    : 'Implicit aria-expanded follows the valid popover’s visibility unless it is an accessibility ancestor.';
  if (method === 'popovertarget' && effect === 'hide-popover')
    return `${expanded} The hide action has no implicit aria-details relation.`;
  return `${expanded} Implicit aria-details normally points to the popover, except for a next immediate accessibility sibling${method === 'commandfor' || effect === 'toggle-popover' ? ' or an invoker inside its associated popover' : ''}.`;
}

function rowFor(
  node: WireNode,
  link: Link,
  name: string,
  blocked: string | null,
  commandIssue: string | null,
  report: Report,
): Row {
  const { method, id, target } = link;
  const popAction = node.attributes['popovertargetaction']?.toLowerCase();
  const action =
    method === 'interestfor'
      ? 'interest'
      : method === 'commandfor'
        ? commandOf(node)
        : popAction === 'hide' || popAction === 'show'
          ? popAction
          : 'toggle';
  let effect: Effect = 'none';
  let status = blocked ?? link.issue ?? '';
  if (!status && target) {
    if (method === 'interestfor') {
      effect = target.popover ? 'show-popover' : 'event';
      status = target.popover
        ? 'Interest can show this popover.'
        : 'The target receives an interest event; a visible change needs script.';
    } else if (method === 'commandfor') {
      if (commandIssue) {
        // HTML dispatches popover commands on any HTML element, independently of popover state.
        if (isPopoverCommand(action) && target.html) effect = 'event';
        status = commandIssue + (effect === 'event' ? ' Only the command event is dispatched.' : '');
      } else if (action.startsWith('--')) {
        effect = 'event';
        status = 'Dispatches a custom command event; HTML supplies no action.';
      } else if (isPopoverCommand(action) || isDialogCommand(action)) {
        effect = action;
      }
    } else if (target.popover) {
      effect = action === 'show' ? 'show-popover' : action === 'hide' ? 'hide-popover' : 'toggle-popover';
    } else {
      status = 'The target is not an HTML popover.';
    }
  }
  if (!status) {
    switch (effect) {
      case 'show-popover':
        status = 'Shows the popover if it is hidden.';
        break;
      case 'hide-popover':
        status = 'Hides the popover if it is showing.';
        break;
      case 'toggle-popover':
        status = 'Shows a hidden popover or hides a showing one.';
        break;
      case 'show-modal':
        status = 'Opens a closed dialog as modal; an already-open dialog is unchanged.';
        break;
      case 'close':
        status = 'Closes the dialog if open.';
        break;
      case 'request-close':
        status = 'Requests closure if open, even with closedby="none"; a listener can cancel it.';
        break;
      default:
        status = 'No native action.';
    }
  }
  if (method === 'interestfor') status = `Experimental; the HTML Standard does not define this. ${status}`;
  const ancestor =
    !!target && node.scope === target.scope && target.index < node.index && target.end >= node.index;
  const accessibility = mapping(method, effect, ancestor);
  const role = roleOf(node);
  if (accessibility && !ancestor && node.attributes['aria-expanded'] !== undefined) {
    report(
      'static-expanded',
      'warning',
      node,
      'A fixed aria-expanded value can disagree with the native popover state.',
      'Omit the fixed value and let the native expanded state follow visibility. This does not imply aria-controls or aria-haspopup is supplied.',
      AAM + (method === 'commandfor' ? 'att-command-popovers' : 'att-popovertarget'),
    );
  }
  return {
    source: node.source,
    invokerId: node.attributes['id'] ?? '',
    name,
    role: typeof role === 'string' ? role : 'generic',
    method,
    target: id,
    action,
    effect,
    status,
    targetKey: target?.key ?? null,
    accessibility,
  };
}

function describeTarget(node: WireNode): Target {
  const closedby = node.attributes['closedby']?.toLowerCase();
  const dialogDismiss =
    closedby === 'any'
      ? 'Outside clicks and platform close requests can dismiss it.'
      : closedby === 'closerequest'
        ? 'Platform close requests can dismiss it, but outside clicks cannot.'
        : closedby === 'none'
          ? 'Neither outside clicks nor platform close requests dismiss it.'
          : 'Auto: platform close requests can dismiss a modal dialog; a non-modal dialog has no automatic dismissal.';
  const popoverDismiss =
    node.popover === 'manual'
      ? 'No light dismiss or automatic close request.'
      : 'Outside light dismiss can close it; clicking inside an open ancestor can leave the ancestor open.';
  return {
    key: node.key,
    label: node.attributes['id'] ? `#${node.attributes['id']}` : node.source,
    mode: node.popover ?? (node.dialog ? 'dialog' : 'element'),
    parent: node.enclosingTarget?.key ?? null,
    dismiss: node.popover
      ? popoverDismiss + (node.dialog ? ` As a dialog: ${dialogDismiss}` : '')
      : node.dialog
        ? dialogDismiss
        : 'No native popover or dialog dismissal.',
  };
}

export function mapWiring(index: Index): Analysis {
  const rows: Row[] = [];
  const findings: Finding[] = [];
  const targets: Target[] = [];
  const opened = new Set<string>();
  const referenced = new Set<string>();
  const report: Report = (code, severity, node, message, fix, source) => {
    findings.push({ code, severity, message: `${node.source}: ${message}`, fix, source });
  };
  for (const node of index.nodes) {
    const a = node.attributes;
    const id = a['id'];
    if (id && node.scope.ids.get(id) === node && node.scope.duplicates.has(id)) {
      report(
        'duplicate-id',
        'warning',
        node,
        `Duplicate ID ${ref(id)} in this tree; this first element in tree order wins.`,
        'Give each element a unique ID and update its invokers.',
        sources.id,
      );
    }
    if (node.popover && !['', 'auto', 'manual', 'hint'].includes(a['popover']?.toLowerCase() ?? '')) {
      report(
        'invalid-popover',
        'warning',
        node,
        'Invalid popover value; its effective mode is manual.',
        'Use auto, hint, manual, or the empty attribute for auto.',
        sources.popover,
      );
    }
    if (
      node.dialog &&
      a['closedby'] !== undefined &&
      !['any', 'closerequest', 'none'].includes(a['closedby'].toLowerCase())
    ) {
      report(
        'invalid-closedby',
        'warning',
        node,
        'Invalid closedby value; Auto means close requests for modal dialogs and none otherwise.',
        'Use any, closerequest or none, or omit the attribute for Auto.',
        sources.closedby,
      );
    }
    const pop = a['popovertarget'] !== undefined ? linkFor(node, 'popovertarget', index, report) : null;
    const cmd = a['commandfor'] !== undefined ? linkFor(node, 'commandfor', index, report) : null;
    const interest = a['interestfor'] !== undefined ? linkFor(node, 'interestfor', index, report) : null;
    if (!pop && a['popovertargetaction'] !== undefined)
      invokerIssue(node, 'popovertarget', 'popovertargetaction', report);
    if (!cmd && a['command'] !== undefined) invokerIssue(node, 'commandfor', 'command', report);
    const commandIssue =
      cmd || a['command'] !== undefined ? checkCommand(node, cmd?.target ?? null, report) : null;
    if (!pop && !cmd && !interest) continue;
    if (pop?.target && !pop.target.popover) {
      report(
        'not-popover',
        'error',
        node,
        `The first match for ${ref(pop.id)} is not an HTML popover.`,
        'Reference an HTML element with the popover attribute.',
        sources.popovertarget,
      );
    }
    const click = cmd?.target && eligible(node, 'commandfor') ? cmd : (pop ?? cmd);
    if (cmd && pop && eligible(node, 'commandfor')) {
      report(
        'both-targets',
        'info',
        node,
        cmd.target
          ? 'Resolved commandfor takes precedence over popovertarget, even for an unknown command.'
          : 'Unresolved commandfor falls back to popovertarget.',
        'Keep only the intended click wiring.',
        sources.button,
      );
    }
    const name = index.name(node);
    if (
      !name &&
      !node.markupHidden &&
      ((click && eligible(node, click.method)) || (interest && eligible(node, 'interestfor')))
    ) {
      report(
        'missing-name',
        'error',
        node,
        'This invoker has no accessible name in the supported markup computation.',
        'Provide visible button text, a native label, or an accessible label.',
        sources.name,
      );
    }
    let blocked: string | null = null;
    if (node.inert || node.scope.template) {
      blocked = node.scope.template
        ? 'The invoker is in inert template content.'
        : 'The invoker is in an inert subtree.';
      report(
        'inert-invoker',
        'warning',
        node,
        blocked,
        'Place the user-facing invoker in active, non-inert content.',
        node.scope.template ? sources.template : sources.inert,
      );
    } else if (
      node.html &&
      ['button', 'input'].includes(node.tag) &&
      (a['disabled'] !== undefined || node.fieldsetDisabled)
    ) {
      blocked = 'The invoker is disabled and cannot be activated by the user.';
      report(
        'disabled-invoker',
        'warning',
        node,
        blocked,
        'Enable the control or its disabled fieldset when the action is available.',
        sources.disabled,
      );
    }
    const add = (row: Row) => {
      rows.push(row);
      if (row.targetKey) {
        referenced.add(row.targetKey);
        if (['show-modal', 'show-popover', 'toggle-popover'].includes(row.effect)) opened.add(row.targetKey);
      }
    };
    if (click) {
      const form = eligible(node, click.method) ? formAction(node) : null;
      if (form)
        report(
          'form-action',
          'warning',
          node,
          `This control ${form} instead of activating its target.`,
          'Use an HTML button with type="button" for a non-submitting invoker.',
          node.tag === 'input' ? sources.input : sources.button,
        );
      add(
        rowFor(
          node,
          click,
          name,
          blocked ?? (form ? `This control ${form}; no invoker action.` : null),
          commandIssue,
          report,
        ),
      );
    }
    if (interest) add(rowFor(node, interest, name, blocked, null, report));
  }
  for (const node of index.nodes) {
    if (!node.popover && !node.dialog && !referenced.has(node.key)) continue;
    const target = describeTarget(node);
    if (node.scope.template) {
      targets.push({ ...target, dismiss: 'Inert template content; not part of the live dismissal stack.' });
      continue;
    }
    targets.push(target);
    if (
      (node.popover || node.dialog) &&
      !opened.has(node.key) &&
      !(node.dialog && node.attributes['open'] !== undefined)
    ) {
      report(
        'no-opener',
        'info',
        node,
        'No declarative opener was detected in this markup.',
        'Check for an opener elsewhere or in script; if needed, add a button referencing this target.',
        node.popover ? sources.popovertarget : sources.button,
      );
    }
  }
  const errors = findings.filter((finding) => finding.severity === 'error').length;
  const verdict = !rows.length
    ? 'No declarative invoker connections found'
    : `${rows.length} invoker connection${rows.length === 1 ? '' : 's'}; ${errors ? `${errors} wiring or naming error${errors === 1 ? '' : 's'}` : 'no wiring or naming errors detected'}`;
  return { rows, findings, targets, verdict };
}
