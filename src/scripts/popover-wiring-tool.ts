import { analyze } from '../lib/invokers/model';
import { reportView } from '../lib/invokers/views';
import { decodeState, encodeState, SHARE_VERSION } from '../lib/invokers/share';
import { mount } from '../lib/view/h';
import { toMarkdown } from '../lib/invokers/report';

export function start(root: HTMLElement): void {
  const find = <T extends HTMLElement>(selector: string) => {
    const node = root.querySelector<T>(selector);
    if (!node) throw new Error(`Missing popover checker element: ${selector}`);
    return node;
  };
  const input = find<HTMLTextAreaElement>('#wire-html');
  const report = find('#wire-report');
  const status = find('#wire-status');
  const notice = find('[data-wire-notice]');
  const copyStatus = find('#wire-copy-status');
  const fallback = find<HTMLInputElement>('#wire-link');
  const manual = find('#wire-manual');
  const reportManual = find('#wire-report-manual');
  const reportText = find<HTMLTextAreaElement>('#wire-report-text');
  notice.hidden = true;
  const render = () => {
    const result = analyze(input.value);
    if (!result.ok) {
      input.setAttribute('aria-invalid', 'true');
      report.replaceChildren();
      status.textContent = result.error.message;
      return false;
    }
    input.removeAttribute('aria-invalid');
    status.textContent = result.value.verdict;
    mount(report, reportView(result.value));
    return true;
  };
  const shared = new URLSearchParams(location.search).get('s');
  if (shared !== null) {
    const state = decodeState(shared);
    if (state.ok) input.value = state.value.html;
    else {
      notice.hidden = false;
      notice.textContent = state.error.message;
    }
  }
  render();
  let timer = 0;
  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    notice.hidden = true;
    manual.hidden = true;
    reportManual.hidden = true;
    copyStatus.textContent = '';
    timer = window.setTimeout(render, 120);
  });
  find('[data-wire-copy]').addEventListener('click', () => {
    window.clearTimeout(timer);
    if (!render()) {
      copyStatus.textContent = 'Fix the input before copying a link.';
      return;
    }
    const state = encodeState({ v: SHARE_VERSION, html: input.value });
    if (!state.ok) {
      copyStatus.textContent = state.error.message;
      return;
    }
    const url = new URL('/popover-wiring/', location.origin);
    url.searchParams.set('s', state.value);
    history.replaceState(history.state, '', url);
    const showLink = () => {
      manual.hidden = false;
      fallback.value = url.href;
      fallback.focus();
      fallback.select();
      copyStatus.textContent = 'Select and copy the link below.';
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url.href).then(() => {
        copyStatus.textContent = 'Link copied.';
      }, showLink);
    } else showLink();
  });
  find('[data-wire-copy-report]').addEventListener('click', () => {
    window.clearTimeout(timer);
    const result = analyze(input.value);
    if (!result.ok || !render()) {
      copyStatus.textContent = 'Fix the input before copying a report.';
      return;
    }
    // The report links back to this map when the markup fits in a share link.
    const state = encodeState({ v: SHARE_VERSION, html: input.value });
    let link: string | null = null;
    if (state.ok) {
      const url = new URL('/popover-wiring/', location.origin);
      url.searchParams.set('s', state.value);
      link = url.href;
    }
    const text = toMarkdown(result.value, link);
    const showReport = () => {
      reportManual.hidden = false;
      reportText.value = text;
      reportText.focus();
      reportText.select();
      copyStatus.textContent = 'Select and copy the report below.';
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(() => {
        copyStatus.textContent = 'Report copied as Markdown.';
      }, showReport);
    } else showReport();
  });
}
