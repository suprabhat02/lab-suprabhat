import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The nav is a native popover sheet at every width, grouped by category. From 48rem the header row
// also shows Methodology and About, and the button reads Tools instead of Menu.
const MOBILE = { width: 360, height: 740 };
const TABLET = { width: 768, height: 900 };
const DESKTOP = { width: 1440, height: 900 };

const sheet = (page: Page) => page.locator('[data-nav-sheet]');
const menuButton = (page: Page) => page.locator('.menu-button');
const isOpen = (page: Page) => sheet(page).evaluate((el) => el.matches(':popover-open'));

async function open(page: Page) {
  await menuButton(page).click();
  await expect(page.locator('.site-nav')).toBeVisible();
  await expect.poll(() => isOpen(page)).toBe(true);
}

test.describe('on a phone', () => {
  test.use({ viewport: MOBILE });

  test('the mark leaves each home link named lab home', async ({ page }) => {
    await page.goto('/');
    const home = page.getByRole('link', { name: 'lab home', exact: true });
    await expect(home).toBeVisible();
    await expect(home.locator('svg[aria-hidden="true"][focusable="false"]')).toHaveCount(1);
    await open(page);
    await expect(sheet(page).getByRole('link', { name: 'lab home', exact: true })).toBeVisible();
    await expect(sheet(page).locator('.brand svg[aria-hidden="true"][focusable="false"]')).toHaveCount(1);
  });

  test('the menu button opens a sheet with every nav link, and focus moves into it', async ({ page }) => {
    await page.goto('/specificity/');
    await expect(menuButton(page)).toBeVisible();
    await expect(page.locator('.site-nav')).toBeHidden();
    await menuButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.site-nav')).toBeVisible();
    await expect(page.locator('.site-nav a').first()).toBeFocused();
    await expect(page.locator('.site-nav a[aria-current="page"]')).toHaveText('Specificity');
    for (const link of await page.locator('.site-nav a').all()) {
      const box = await link.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('Esc closes the sheet and returns focus to the menu button', async ({ page }) => {
    await page.goto('/');
    await open(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.site-nav')).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });

  test('the close button closes the sheet', async ({ page }) => {
    await page.goto('/');
    await open(page);
    await page.getByRole('button', { name: 'Close menu' }).click();
    await expect(page.locator('.site-nav')).toBeHidden();
  });

  test('everything behind the open sheet is inert, and stops being inert on close', async ({ page }) => {
    await page.goto('/');
    await open(page);
    const inert = () =>
      page.evaluate(() =>
        [
          '.skip-link',
          '.site-header-inner > .brand',
          '.menu-button',
          '.theme-toggle',
          '.site-main',
          '.site-footer',
        ].map((s) => document.querySelector<HTMLElement>(s)?.inert),
      );
    expect(await inert()).toEqual([true, true, true, true, true, true]);
    await page.keyboard.press('Escape');
    expect(await inert()).toEqual([false, false, false, false, false, false]);
  });

  test('Tab never leaves the open sheet for the page behind it', async ({ page, browserName }) => {
    // WebKit skips links on Tab by default, so this walk is Chromium and Firefox only.
    test.skip(browserName === 'webkit', 'WebKit does not Tab to links by default');
    await page.goto('/');
    await open(page);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const where = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active || active === document.body) return 'outside-document';
        return active.closest('[data-nav-sheet]') ? 'sheet' : 'page';
      });
      expect(where).not.toBe('page');
    }
  });

  test('the open sheet causes no horizontal scroll at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/playground/');
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  for (const route of ['/', '/specificity/']) {
    for (const theme of ['dark', 'light'] as const) {
      test(`${route} has no serious axe violations with the menu open (${theme})`, async ({ page }) => {
        test.setTimeout(90_000);
        await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
        await page.goto(route);
        await open(page);
        // Let the slide-in finish so axe reads final colours.
        await page.waitForTimeout(400);
        const results = await new AxeBuilder({ page })
          .include('[data-nav-sheet]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        const serious = results.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) }));
        expect(serious).toEqual([]);
      });
    }
  }
});

test('the sheet opens and closes without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: MOBILE });
  const page = await context.newPage();
  try {
    await page.goto('http://localhost:4322/about/');
    await menuButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.site-nav')).toBeVisible();
    await expect(page.locator('.site-nav a')).toHaveCount(9);
    await expect(page.locator('.site-nav').getByRole('link', { name: 'Popovers' })).toHaveAttribute(
      'href',
      '/popover-wiring/',
    );
    await page.keyboard.press('Escape');
    await expect(page.locator('.site-nav')).toBeHidden();
  } finally {
    await context.close();
  }
});

test('the backdrop closes the sheet on a tablet', async ({ page }) => {
  await page.setViewportSize(TABLET);
  await page.goto('/');
  await open(page);
  await page.mouse.click(40, 400);
  await expect.poll(() => isOpen(page)).toBe(false);
});

test('the sheet stays usable when the viewport grows past 48rem', async ({ page }) => {
  await page.setViewportSize(TABLET);
  await page.goto('/');
  await open(page);
  await page.setViewportSize(DESKTOP);
  expect(await isOpen(page)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => isOpen(page)).toBe(false);
  expect(await page.evaluate(() => document.querySelector<HTMLElement>('.site-main')?.inert)).toBe(false);
});

test('from 48rem the header shows Tools, Methodology and About, and the sheet groups tools', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/methodology/');
  const site = page.getByRole('navigation', { name: 'Site', exact: true });
  await expect(site.getByRole('link')).toHaveText(['Methodology', 'About']);
  await expect(site.getByRole('link', { name: 'Methodology' })).toHaveAttribute('aria-current', 'page');
  await expect(menuButton(page)).toHaveAccessibleName('Tools');
  await open(page);
  const main = page.getByRole('navigation', { name: 'Main', exact: true });
  const groups = await main.getByRole('list').evaluateAll((lists) =>
    lists.map((list) => ({
      label: list.getAttribute('aria-labelledby')
        ? document.getElementById(list.getAttribute('aria-labelledby') ?? '')?.textContent?.trim()
        : null,
      links: [...list.querySelectorAll('a')].map((a) => a.textContent?.trim()),
    })),
  );
  expect(groups.map((group) => group.label)).toEqual(['CSS', 'Accessibility', 'HTML', 'The lab']);
  expect(groups.at(-1)?.links).toEqual(['All tools', 'Methodology', 'About']);
  expect(groups.flatMap((group) => group.links)).toHaveLength(9);
});

test('below 48rem the button reads Menu and the header row has no page links', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/');
  await expect(menuButton(page)).toHaveAccessibleName('Menu');
  await expect(page.getByRole('navigation', { name: 'Site', exact: true })).toBeHidden();
});

test('without the Popover API the links fall back to a visible row', async ({ page }) => {
  // No engine under test lacks the Popover API, so check the fallback rules themselves.
  await page.goto('/');
  const fallback = await page.evaluate(() => {
    const found: string[] = [];
    const walk = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (
          rule instanceof CSSSupportsRule &&
          rule.conditionText.replace(/\s+/g, ' ').includes('not selector(:popover-open)')
        ) {
          found.push(rule.cssText.replace(/\s+/g, ' '));
        } else if ('cssRules' in rule) {
          walk((rule as CSSGroupingRule).cssRules);
        }
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found.join(' ');
  });
  expect(fallback).toMatch(/\.site-header \.menu-button\s*\{\s*display: none;/);
  expect(fallback).toMatch(/\.header-links\s*\{\s*display: none;/);
  expect(fallback).toMatch(/\.nav-sheet\s*\{\s*display: contents;/);
  expect(fallback).toMatch(/\.nav-sheet-head, \.nav-sheet-eyebrow, \.nav-sheet-foot\s*\{\s*display: none;/);
});

test.describe('card spotlight', () => {
  test.use({ viewport: DESKTOP });

  test('a fine pointer over a card sets its spotlight position', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.tool-item').first();
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    if (!box) throw new Error('Missing card.');
    await page.mouse.move(box.x + 60, box.y + 40);
    await page.mouse.move(box.x + 80, box.y + 50);
    await expect.poll(() => card.evaluate((el) => el.style.getPropertyValue('--mx'))).toMatch(/^\d+px$/);
  });

  test('reduced motion turns the spotlight off', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const card = page.locator('.tool-item').first();
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    if (!box) throw new Error('Missing card.');
    await page.mouse.move(box.x + 60, box.y + 40);
    await page.mouse.move(box.x + 80, box.y + 50);
    await page.waitForTimeout(200);
    expect(await card.evaluate((el) => el.style.getPropertyValue('--mx'))).toBe('');
  });
});
