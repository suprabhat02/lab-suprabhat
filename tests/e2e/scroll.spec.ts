import { expect, test } from '@playwright/test';

/**
 * Scrolling must stay on the compositor and the page must not change length mid-scroll.
 * See docs/decisions.md, "Smooth scrolling".
 */

const ROUTES = [
  '/',
  '/specificity/',
  '/playground/',
  '/accessible-name/',
  '/focus-order/',
  '/stylesheet-audit/',
  '/about/',
  '/tools/',
  '/methodology/',
  '/404.html',
];

/** Properties a scroll-linked animation may change and still run off the main thread. */
const COMPOSITOR_ONLY = new Set(['opacity', 'transform', 'translate', 'scale', 'rotate']);

test.describe('scrolling stays on the compositor', () => {
  for (const route of ROUTES) {
    test(`no fixed background attachment on ${route}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route);
      // Fixed backgrounds force main-thread scrolling and a full repaint on every frame in Chromium.
      const fixed = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll('*')) {
          for (const pseudo of [null, '::before', '::after']) {
            if (
              getComputedStyle(el, pseudo)
                .backgroundAttachment.split(',')
                .some((v) => v.trim() === 'fixed')
            ) {
              out.push(`${el.tagName.toLowerCase()}.${String(el.className)}${pseudo ?? ''}`);
            }
          }
        }
        return out;
      });
      expect(fixed).toEqual([]);
    });
  }

  test('scroll-linked animations change only compositor properties', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ['/', '/specificity/', '/tools/']) {
      await page.goto(route);
      const { offenders, linked } = await page.evaluate(
        (allowed) => {
          const bad: string[] = [];
          let count = 0;
          for (const animation of document.getAnimations()) {
            const timeline = animation.timeline;
            // Document timelines are time-based; only scroll and view timelines are linked to scroll.
            if (!timeline || timeline instanceof DocumentTimeline) continue;
            const effect = animation.effect;
            if (!(effect instanceof KeyframeEffect)) continue;
            count += 1;
            for (const frame of effect.getKeyframes()) {
              for (const key of Object.keys(frame)) {
                if (['offset', 'computedOffset', 'easing', 'composite'].includes(key)) continue;
                const property = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
                if (!allowed.includes(property))
                  bad.push(`${route} ${String((animation as CSSAnimation).animationName)}: ${property}`);
              }
            }
          }
          return { offenders: bad, linked: count };
        },
        [...COMPOSITOR_ONLY],
      );
      expect(offenders, route).toEqual([]);
      // Where scroll timelines are supported the header layer is always linked, so this check can't
      // pass vacuously.
      if (await page.evaluate(() => CSS.supports('animation-timeline: scroll()'))) {
        expect(linked, route).toBeGreaterThan(0);
      }
    }
  });

  test('the header keeps its height when the page scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/specificity/');
    const header = page.locator('.site-header');
    const before = await header.evaluate((el) => el.getBoundingClientRect().height);
    await page.evaluate(() => window.scrollTo(0, 400));
    await page.waitForTimeout(100);
    expect(await header.evaluate((el) => el.getBoundingClientRect().height)).toBe(before);
  });

  test('both progress arcs finish their own half of the scroll range', async ({ page }) => {
    await page.goto('/about/');
    const arcs = page.locator('.to-top-half');
    const rotations = () =>
      arcs.evaluateAll((els) => els.map((el) => getComputedStyle(el, '::before').rotate));
    if (!(await page.evaluate(() => CSS.supports('animation-timeline: scroll()')))) {
      expect(await rotations()).toEqual(['none', 'none']);
      return;
    }
    await expect.poll(rotations).toEqual(['-180deg', '-180deg']);
    await page.evaluate(() =>
      scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * 0.75, behavior: 'instant' }),
    );
    await expect.poll(async () => (await rotations()).map(parseFloat)).toEqual([0, expect.closeTo(-90, 0)]);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect.poll(rotations).toEqual(['0deg', '0deg']);
  });
});

test.describe('deferred sections', () => {
  // A deferred block above a link target makes deep links land in the wrong place: the block renders
  // after the jump and its real height differs from the placeholder, pushing the target under the
  // sticky header. Targets inside a deferred block are fine; the browser renders that block first.
  test('no deferred block sits above a link target', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      const offenders = await page.evaluate(() => {
        const deferred = [...document.querySelectorAll('.section-deferred')];
        const linked = new Set(
          [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map((a) => a.hash.slice(1)),
        );
        const targets = [...document.querySelectorAll<HTMLElement>('main [id]')].filter(
          (el) => /^H[2-6]$/.test(el.tagName) || linked.has(el.id),
        );
        const out: string[] = [];
        for (const block of deferred) {
          for (const target of targets) {
            if (block.contains(target)) continue;
            if (block.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) {
              out.push(`#${target.id} after .${[...block.classList].join('.')}`);
            }
          }
        }
        return out;
      });
      expect(offenders, route).toEqual([]);
    }
  });

  for (const width of [320, 390, 600, 768, 1024, 1440, 1920]) {
    test(`placeholder heights are within 15% of the real height at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ROUTES) {
        await page.goto(route);
        await page.evaluate(() => document.fonts.ready);
        const sections = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.section-deferred')].map((el) => {
            const intrinsic = getComputedStyle(el).containIntrinsicHeight;
            const estimate = Number.parseFloat(intrinsic.replace('auto', ''));
            // CSSOM writes are allowed by the CSP; this renders the section for measuring.
            el.style.contentVisibility = 'visible';
            const real = el.getBoundingClientRect().height;
            el.style.contentVisibility = '';
            return { label: el.getAttribute('aria-labelledby') ?? el.className, intrinsic, estimate, real };
          }),
        );
        for (const { label, intrinsic, estimate, real } of sections) {
          expect(Number.isFinite(estimate), `${route} ${label}: ${intrinsic}`).toBe(true);
          const drift = Math.abs(estimate - real) / real;
          expect(drift, `${route} ${label}: estimate ${estimate}px, real ${Math.round(real)}px`).toBeLessThan(
            0.15,
          );
        }
      }
    });
  }
});
