import { buildContender } from '../lib/app/model';
import { anatomyView, playgroundScoreView } from '../lib/app/views';
import { calculate, formatSpecificity } from '../lib/cascade/specificity';
import { mount } from '../lib/view/h';
import { playgroundReport } from '../lib/app/report';
import { copyReport, resetReport } from '../lib/report/copy';
import type { ReportTarget } from '../lib/report/copy';

export function start(
  input: HTMLInputElement,
  output: HTMLElement,
  status: HTMLElement,
  score: HTMLElement,
  report: { button: HTMLButtonElement; target: ReportTarget },
): void {
  function render(): void {
    const contender = buildContender(input.value, calculate);
    if (contender.parsed.ok) {
      input.removeAttribute('aria-invalid');
      status.textContent = contender.parsed.value
        .map((result) => `${result.selector}: specificity ${formatSpecificity(result.value)}.`)
        .join(' ');
    } else {
      input.setAttribute('aria-invalid', 'true');
      status.textContent = contender.parsed.error.message;
    }
    mount(output, anatomyView([contender]));
    mount(score, playgroundScoreView(contender));
  }

  render();
  input.addEventListener('input', () => {
    resetReport(report.target);
    report.target.status.textContent = '';
    render();
  });
  report.button.addEventListener('click', () => {
    // The selector itself goes in the report; nothing is put in a URL.
    copyReport(playgroundReport(buildContender(input.value, calculate)), report.target);
  });
}
