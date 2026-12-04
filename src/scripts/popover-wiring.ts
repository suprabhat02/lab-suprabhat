export {};
const root = document.querySelector<HTMLElement>('[data-wiring-app]');
if (root) {
  let pending: Promise<void> | undefined;
  const load = () => {
    pending ??= import('./popover-wiring-tool')
      .then(({ start }) => {
        start(root);
        root.removeEventListener('focusin', load);
        root.removeEventListener('input', load);
        root.removeEventListener('click', firstClick, true);
      })
      .catch((error: unknown) => {
        pending = undefined;
        const notice = root.querySelector<HTMLElement>('[data-wire-notice]');
        if (notice) {
          notice.hidden = false;
          notice.textContent = 'The checker could not load. Interact with the input to retry.';
        }
        console.error('Could not load the popover checker.', error);
      });
    return pending;
  };
  function firstClick(event: MouseEvent) {
    const button =
      event.target instanceof Element &&
      event.target.closest<HTMLButtonElement>('[data-wire-copy], [data-wire-copy-report]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    void load().then(() => {
      if (pending) button.click();
    });
  }
  root.addEventListener('focusin', load);
  root.addEventListener('input', load);
  root.addEventListener('click', firstClick, true);
  if (new URLSearchParams(location.search).has('s')) void load();
}
