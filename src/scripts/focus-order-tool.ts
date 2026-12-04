import { parseDom } from '../lib/accname/adapters/dom';
import { errorMessage } from '../lib/app/views';
import { analyze, DEFAULT_HTML } from '../lib/focusorder/model';
import { decodeState, encodeState, SHARE_VERSION } from '../lib/focusorder/share';
import { analysisView, verdictView } from '../lib/focusorder/views';
import { mount } from '../lib/view/h';
import { toMarkdown } from '../lib/focusorder/report';
import { copyReport, resetReport } from '../lib/report/copy';

export function start(app: HTMLElement): void {
  const find = <T extends Element>(selector: string): T => {
    const element = app.querySelector<T>(selector);
    if (!element) throw new Error(`Missing focus order tool element: ${selector}`);
    return element;
  };
  const input = find<HTMLTextAreaElement>('[data-focus-html]');
  const output = find<HTMLElement>('[data-focus-output]');
  const answer = find<HTMLElement>('[data-focus-answer]');
  const live = find<HTMLElement>('[data-focus-live]');
  const notice = find<HTMLElement>('[data-focus-notice]');
  const copy = find<HTMLButtonElement>('[data-focus-copy]');
  const copyStatus = find<HTMLElement>('[data-focus-copy-status]');
  const fallback = find<HTMLInputElement>('[data-focus-link]');
  const fallbackWrap = find<HTMLElement>('[data-focus-link-wrap]');
  const reportTarget = {
    status: copyStatus,
    wrap: find<HTMLElement>('[data-focus-report-wrap]'),
    field: find<HTMLTextAreaElement>('[data-focus-report]'),
  };

  let timer = 0;
  let announceTimer = 0;
  const shared = new URLSearchParams(location.search).get('s');
  if (shared !== null) {
    const decoded = decodeState(shared);
    if (decoded.ok && analyze(decoded.value.html, parseDom).ok) {
      input.value = decoded.value.html;
    } else {
      input.value = DEFAULT_HTML;
      notice.hidden = false;
      notice.textContent = decoded.ok
        ? 'This link could not be restored. The default example is shown instead.'
        : decoded.error.message;
    }
  }

  const render = (announce = true) => {
    window.clearTimeout(announceTimer);
    const result = analyze(input.value, parseDom);
    if (!result.ok) {
      input.setAttribute('aria-invalid', 'true');
      mount(answer, []);
      mount(output, errorMessage(result.error.message));
      live.textContent = result.error.message;
      return result;
    }
    input.removeAttribute('aria-invalid');
    mount(answer, verdictView(result.value));
    mount(output, analysisView(result.value));
    if (announce) {
      announceTimer = window.setTimeout(() => {
        live.textContent = `${result.value.verdict}.`;
      }, 300);
    }
    return result;
  };

  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    window.clearTimeout(announceTimer);
    timer = window.setTimeout(() => render(), 120);
    copyStatus.textContent = '';
    fallbackWrap.hidden = true;
    resetReport(reportTarget);
  });

  copy.addEventListener('click', () => {
    window.clearTimeout(timer);
    if (!render(false).ok) {
      copyStatus.textContent = 'Fix the HTML before copying a link.';
      return;
    }
    const encoded = encodeState({ v: SHARE_VERSION, html: input.value });
    if (!encoded.ok) {
      copyStatus.textContent = encoded.error.message;
      return;
    }
    const url = new URL('/focus-order/', location.origin);
    url.searchParams.set('s', encoded.value);
    history.replaceState(history.state, '', url);
    const manual = () => {
      fallbackWrap.hidden = false;
      fallback.value = url.href;
      fallback.focus();
      fallback.select();
      copyStatus.textContent = 'Select the link below and copy it with Ctrl+C or Cmd+C.';
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url.href).then(() => {
        copyStatus.textContent = 'Link copied.';
      }, manual);
    } else manual();
  });

  find<HTMLButtonElement>('[data-focus-copy-report]').addEventListener('click', () => {
    window.clearTimeout(timer);
    const result = render(false);
    if (!result.ok) {
      copyStatus.textContent = 'Fix the HTML before copying a report.';
      return;
    }
    // Link back to this trace when the markup fits in a share link; the page URL stays as it is.
    const encoded = encodeState({ v: SHARE_VERSION, html: input.value });
    let link: string | null = null;
    if (encoded.ok) {
      const url = new URL('/focus-order/', location.origin);
      url.searchParams.set('s', encoded.value);
      link = url.href;
    }
    copyReport(toMarkdown(result.value, link), reportTarget);
  });

  render(shared !== null || input.value !== DEFAULT_HTML);
}
