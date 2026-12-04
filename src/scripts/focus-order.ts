// Page entry: loads the controller on first interaction, or straight away for a shared link.
export {};
const app = document.querySelector<HTMLElement>('[data-focus-app]');
if (app) {
  let loading = false;
  let ready = false;
  let pending: HTMLButtonElement | null = null;
  const load = () => {
    if (loading || ready) return;
    loading = true;
    void import('./focus-order-tool')
      .then(({ start }) => {
        start(app);
        ready = true;
        app.removeEventListener('click', hold, true);
        pending?.click();
        pending = null;
      })
      .catch((error: unknown) => {
        loading = false;
        const notice = app.querySelector<HTMLElement>('[data-focus-notice]');
        if (notice) {
          notice.hidden = false;
          notice.textContent = 'The tool could not load. Try interacting again or reload the page.';
        }
        console.error('Could not load the focus order tool.', error);
      });
  };
  // Hold an early Copy link or Copy report click and replay it once the controller is ready.
  function hold(event: MouseEvent) {
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[data-focus-copy], [data-focus-copy-report]')
        : null;
    if (!button || ready) return;
    event.preventDefault();
    event.stopPropagation();
    pending = button;
    load();
  }
  app.addEventListener('click', hold, true);
  app.addEventListener('focusin', load);
  app.addEventListener('pointerdown', load);
  app.addEventListener('input', load);
  if (new URLSearchParams(location.search).has('s')) load();
}
