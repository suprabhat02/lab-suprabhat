// @ts-check
// Inlined at the end of <body> by BaseLayout and allowed by its CSP hash (astro.config.mjs).
// Progressive enhancement only: the menu works natively without it (Popover API), and cards keep
// their CSS hover. Keep it small; scripts/report-sizes.mjs enforces an inline budget.
(function () {
  var doc = document;

  // ---------- Navigation sheet ----------
  var sheet = doc.querySelector('[data-nav-sheet]');
  if (sheet instanceof HTMLElement && 'hidePopover' in sheet) {
    var nav = sheet;
    /** @type {HTMLElement[]} */
    var inerted = [];

    /** Inert every element outside the sheet, so Tab and screen readers stay inside it. */
    var lock = function () {
      /** @type {Element} */
      var node = nav;
      while (node.parentElement && node !== doc.body) {
        var parent = node.parentElement;
        for (var sibling of parent.children) {
          if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
            sibling.inert = true;
            inerted.push(sibling);
          }
        }
        node = parent;
      }
    };
    var unlock = function () {
      inerted.forEach(function (el) {
        el.inert = false;
      });
      inerted = [];
    };

    // Unlock before the browser returns focus to the menu button, which must not be inert then.
    nav.addEventListener('beforetoggle', function (event) {
      if (/** @type {ToggleEvent} */ (event).newState === 'closed') unlock();
    });
    nav.addEventListener('toggle', function () {
      if (!nav.matches(':popover-open') || inerted.length) return;
      lock();
      var first = nav.querySelector('.site-nav a');
      if (first instanceof HTMLElement) first.focus();
    });

    // From 80rem the links are an inline row; an open sheet would be stuck in the top layer.
    var wide = matchMedia('(min-width: 80rem)');
    wide.addEventListener('change', function () {
      if (wide.matches && nav.matches(':popover-open')) nav.hidePopover();
    });
  }

  // ---------- Card spotlight ----------
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  /** @type {PointerEvent | null} */
  var pending = null;

  var paint = function () {
    var event = pending;
    pending = null;
    if (!event || !(event.target instanceof Element)) return;
    var card = event.target.closest('.tool-item');
    if (!(card instanceof HTMLElement)) return;
    var box = card.getBoundingClientRect();
    card.style.setProperty('--mx', Math.round(event.clientX - box.left) + 'px');
    card.style.setProperty('--my', Math.round(event.clientY - box.top) + 'px');
  };

  doc.querySelectorAll('[data-spotlight]').forEach(function (grid) {
    grid.addEventListener('pointermove', function (event) {
      if (!fine.matches || reduce.matches) return;
      var first = pending === null;
      pending = /** @type {PointerEvent} */ (event);
      if (first) requestAnimationFrame(paint);
    });
  });
})();
