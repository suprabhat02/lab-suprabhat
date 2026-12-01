import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { inspectKeyframes } from './keyframes';
import { HERO_PAIRS } from '../../src/lib/app/defaults';

/** A length token's value as the page resolves it, so stroke assertions follow the token ladder. */
const strokeToken = (page: Page, token: string) =>
  page.evaluate((t) => getComputedStyle(document.documentElement).getPropertyValue(t).trim(), token);

const ROUTES = [
  '/',
  '/specificity/',
  '/playground/',
  '/accessible-name/',
  '/focus-order/',
  '/popover-wiring/',
  '/stylesheet-audit/',
  '/about/',
  '/tools/',
  '/methodology/',
  '/404.html',
];
const label = (text: string) => text.replace(/`/g, '');
const stage = (page: Page) => page.locator('[data-hero-stage]');
const chip = (page: Page, index: number) => page.locator(`label[for="hero-pair-${index + 1}"]`);

test('card scenes rest until engaged and use only transform, opacity or colour', async ({page}) => {
  await page.goto('/');
  const scenes = page.locator('[data-scene]');
  const names = () => scenes.locator('*').evaluateAll(nodes =>
    [...new Set(nodes.map(el => getComputedStyle(el).animationName))]);
  // Measure rendered scenes, not the skipped content-visibility subtree.
  await scenes.first().scrollIntoViewIfNeeded();
  await page.mouse.move(0,0);
  expect(await names()).toEqual(['none']);
  for (const scene of await scenes.all()) {
    const slug = await scene.getAttribute('data-scene');
    const link = page.locator(`.tool-item:has([data-scene="${slug}"]) a`);
    await link.focus();
    const report = () => inspectKeyframes(page,
      ['transform','translate','rotate','scale','opacity','color','fill','stroke'], `[data-scene="${slug}"]`);
    await expect.poll(async () => (await report()).linked, String(slug)).toBeGreaterThan(0);
    expect((await report()).offenders).toEqual([]);
    await expect(scene.locator('svg')).toHaveAttribute('focusable', 'false');
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  const card = page.locator('.tool-item').first();
  await card.hover();
  expect(await names()).toEqual(['none']);
  await page.emulateMedia({reducedMotion:'no-preference', forcedColors:'active'});
  expect(await names()).toEqual(['none']);
});

/** A token's resolved colour, read through a probe element. */
const tokenColor = (page: Page, token: string) =>
  page.evaluate((t) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${t})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);

test.describe('hero pair picker', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('only the checked pair is in the accessibility tree, inside a polite live region', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(stage(page)).toHaveAttribute('aria-live', 'polite');
    for (const [index, pair] of HERO_PAIRS.entries()) {
      await chip(page, index).click();
      await expect(page.getByRole('radio', { name: label(pair.label), exact: true })).toBeChecked();
      await expect(page.locator('.hero-panel:visible')).toHaveCount(1);
      const tree = await stage(page).ariaSnapshot();
      const codes = new Set(
        [...tree.matchAll(/^\s*- code: (.+)$/gm)].map(([, text = '']) => text.replace(/^"(.*)"$/, '$1')),
      );
      for (const selector of pair.selectors) expect(codes).toContain(selector);
      for (const other of HERO_PAIRS.flatMap((p) => p.selectors)) {
        if (!(pair.selectors as readonly string[]).includes(other)) expect(codes).not.toContain(other);
      }
    }
  });

  test('arrow keys move between the chips, with a visible focus ring and 24px targets', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await page.locator('#hero-pair-1').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#hero-pair-2')).toBeChecked();
    await expect(page.locator('#hero-pair-2')).toBeFocused();
    await expect(page.locator('.hero-panel').nth(1)).toBeVisible();
    await expect(chip(page, 1)).toHaveCSS('outline-style', 'solid');
    await expect(chip(page, 1)).toHaveCSS('outline-width', await strokeToken(page, '--stroke-emphasis'));
    expect(await chip(page, 1).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
    for (const [index] of HERO_PAIRS.entries()) {
      const box = await chip(page, index).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(24);
      expect(box?.width).toBeGreaterThanOrEqual(24);
    }
    // Checked is marked by a check icon and weight, not only by colour.
    await expect(chip(page, 1).locator('.hero-chip-check')).toBeVisible();
    await expect(chip(page, 0).locator('.hero-chip-check')).toBeHidden();
    await expect(chip(page, 1)).toHaveCSS('font-weight', '600');
  });

  test('forced colors: chips keep real borders and the checked chip uses Highlight', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/');
    for (const [index] of HERO_PAIRS.entries()) {
      await expect(chip(page, index)).toHaveCSS('border-top-style', 'solid');
    }
    const highlight = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = 'Highlight';
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    await expect(chip(page, 0)).toHaveCSS('border-top-color', highlight);
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`axe passes after switching to each pair (${theme})`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      for (const [index] of HERO_PAIRS.entries()) {
        await chip(page, index).click();
        const results = await new AxeBuilder({ page })
          .include('[data-hero-duel]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        const serious = results.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) }));
        expect(serious, `pair ${index + 1}`).toEqual([]);
      }
    });
  }
});

test('view-transition-name values are unique on every route', async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('*')]
        .map((el) => getComputedStyle(el).getPropertyValue('view-transition-name'))
        .filter((name) => name && name !== 'none'),
    );
    expect(new Set(names).size, `${route}: ${names.join(', ')}`).toBe(names.length);
  }
});

test('navigating from the open sheet lands on a page with the sheet closed', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.locator('.menu-button').click();
  await expect(page.locator('.site-nav')).toBeVisible();
  await page.locator('.site-nav').getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page.locator('.site-nav')).toBeHidden();
  expect(await page.locator('[data-nav-sheet]').evaluate((el) => el.matches(':popover-open'))).toBe(false);
  expect(await page.evaluate(() => document.querySelector<HTMLElement>('.site-main')?.inert)).toBe(false);
});

/**
 * Animations with a perceptible duration. The reduced-motion override leaves 0.01ms transitions,
 * which any engine can still report as running for a frame, so those are not counted.
 */
async function perceptibleAnimations(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.getAnimations().filter((animation) => {
        const duration = Number(animation.effect?.getComputedTiming().duration ?? 0);
        return duration > 1;
      }).length,
  );
}

test.describe('reduced motion', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('no animations run after load, and the hero shows its final state', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const route of ['/', '/specificity/']) {
      await page.goto(route);
      await page.waitForLoadState('load');
      await page.waitForTimeout(100);
      expect(await perceptibleAnimations(page), route).toBe(0);
    }
    await page.goto('/');
    const winner = page.locator('.hero-panel:visible .hero-contender[data-winner]');
    await expect(winner).toHaveCSS('border-top-color', await tokenColor(page, '--accent-border'));
    await expect(winner.locator('.outcome-win')).toHaveCSS('color', await tokenColor(page, '--accent-text'));
    expect(await winner.evaluate((el) => getComputedStyle(el).scale)).toBe('none');
    // Switching pairs is instant too; the global override leaves only 0.01ms transitions.
    await chip(page, 1).click();
    await page.waitForTimeout(50);
    expect(await perceptibleAnimations(page)).toBe(0);
  });
});

test.describe('the opacity rule', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`no text is ever below full opacity during load (${viewport.width}px)`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      // Sampled across the hero's load moment, which ends by 900ms.
      for (const delay of [0, 120, 240, 420, 600, 900]) {
        if (delay) await page.waitForTimeout(120);
        const faded = await page.evaluate(() => {
          const out: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>('body *')) {
            const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
            if (!hasText || el.getClientRects().length === 0) continue;
            let opacity = 1;
            for (let node: Element | null = el; node; node = node.parentElement) {
              opacity *= Number(getComputedStyle(node).opacity);
            }
            if (opacity < 0.999) out.push(`${el.tagName.toLowerCase()}.${el.className}: ${opacity}`);
          }
          return out;
        });
        expect(faded, `${delay}ms`).toEqual([]);
      }
    });

    test(`bento cards in view at load sit in their final position (${viewport.width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      const offsets = await page.locator('.tool-list-bento > *').evaluateAll((cards) =>
        cards.map((card) => ({
          inView: card.getBoundingClientRect().top < innerHeight,
          translate: getComputedStyle(card).translate,
        })),
      );
      for (const card of offsets.filter((c) => c.inView)) expect(card.translate).toMatch(/^(none|0px)$/);
      // Fully scrolled into view, every card has settled.
      for (const card of await page.locator('.tool-list-bento > *').all()) {
        await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await expect
          .poll(() => card.evaluate((el) => getComputedStyle(el).translate))
          .toMatch(/^(none|0px)$/);
      }
    });
  }
});

test.describe('scroll-linked header', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('keeps its height when the page scrolls, so nothing shifts', async ({ page }) => {
    await page.goto('/about/');
    const header = page.locator('.site-header');
    const before = (await header.boundingBox())?.height;
    await page.mouse.wheel(0, 1000);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
    expect((await header.boundingBox())?.height).toBe(before);
    expect(before).toBeGreaterThanOrEqual(64);
  });

  test('every page except 404 has the return link, not a header bar', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.getByRole('link', { name: 'Back to top', exact: true })).toHaveCount(
        route === '/404.html' ? 0 : 1,
      );
      expect(
        await page.locator('.site-header').evaluate((el) => getComputedStyle(el, '::after').content),
      ).toBe('none');
    }
  });

  test('Enter returns to the top and the next Tab reaches the skip link', async ({ page }) => {
    await page.goto('/about/');
    const link = page.getByRole('link', { name: 'Back to top' });
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
    await link.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await link.focus();
    await expect(link).toHaveCSS('opacity', '1');
    await expect(link).toBeInViewport({ ratio: 1 });
  });

  test('forced colors and reduced motion leave the track static', async ({ page }) => {
    for (const media of [
      { forcedColors: 'active' },
      { reducedMotion: 'reduce', forcedColors: 'none' },
    ] as const) {
      await page.emulateMedia(media);
      await page.goto('/about/');
      await expect(page.locator('.to-top')).toHaveCSS('opacity', '1');
      expect(
        await page
          .locator('.to-top-half')
          .evaluateAll((els) => els.map((el) => getComputedStyle(el, '::before').animationName)),
      ).toEqual(['none', 'none']);
    }
  });

  test('the circle leaves the last footer link clear, including at high zoom', async ({ page }) => {
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 225 : 844 });
      await page.goto('/about/');
      await page.evaluate(() =>
        scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
      );
      const circle = page.locator('.to-top');
      await expect(circle).toBeInViewport({ ratio: 1 });
      const a = await circle.boundingBox();
      const b = await page.locator('.site-footer-meta a').last().boundingBox();
      expect(
        a &&
          b &&
          (a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + b.height || b.y >= a.y + a.height),
      ).toBe(true);
      if (width === 320) await expect(circle).not.toHaveCSS('position', 'fixed');
    }
  });

  test('no horizontal scroll at 320px on the home page with the picker', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    for (const [index] of HERO_PAIRS.entries()) {
      await chip(page, index).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
  });
});
