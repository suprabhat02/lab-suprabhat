// Browser side of "Copy report": copy the Markdown, or show it selected in a read-only field when
// the Clipboard API is missing or refused. Shared by every tool so they behave the same.

export interface ReportTarget {
  /** role=status element for the outcome. */
  status: HTMLElement;
  /** Wrapper of the fallback field; hidden until needed. */
  wrap: HTMLElement;
  /** Read-only textarea that receives the report. */
  field: HTMLTextAreaElement;
}

export function copyReport(markdown: string, target: ReportTarget): void {
  const show = () => {
    target.wrap.hidden = false;
    target.field.value = markdown;
    target.field.focus();
    target.field.select();
    target.status.textContent = 'Select and copy the report below.';
  };
  if (!navigator.clipboard?.writeText) {
    show();
    return;
  }
  void navigator.clipboard.writeText(markdown).then(() => {
    target.status.textContent = 'Report copied as Markdown.';
  }, show);
}

/** Hide a stale report once the input changes. */
export function resetReport(target: ReportTarget): void {
  target.wrap.hidden = true;
  target.field.value = '';
}
