import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { parseHtml } from '../../src/lib/accname/adapters/parse5';
import { attr } from '../../src/lib/accname/tree';
import { computeFocusOrder } from '../../src/lib/focusorder/order';
import { encodeState, SHARE_VERSION } from '../../src/lib/focusorder/share';

const route = '/focus-order/';

/**
 * The oracle: render each fixture in a real browser, press Tab through it and compare the order the
 * browser follows with the engine's. Every element that could be a stop has an id. The tool itself
 * never renders pasted HTML; only this test does.
 */
const FIXTURES: ReadonlyArray<readonly [string, string]> = [
  [
    'positive tabindex, ties and natural order',
    `<a id="a" href="#">a</a><a id="b" href="#" tabindex="2">b</a><a id="c" href="#" tabindex="1">c</a>
     <a id="d" href="#" tabindex="2">d</a><button id="e">e</button><div id="f" tabindex="0">f</div>`,
  ],
  [
    'what is skipped',
    `<button id="a">a</button><button id="off" disabled>x</button><button id="neg" tabindex="-1">x</button>
     <div hidden><button id="h">x</button></div><span style="display:none"><a id="n" href="#">x</a></span>
     <div inert><button id="i">x</button></div><a id="no-href">x</a><input id="hid" type="hidden">
     <button id="z">z</button>`,
  ],
  [
    'disabled fieldset and its first legend',
    `<fieldset disabled><legend><button id="legend">l</button></legend><input id="in"></fieldset>
     <button id="after">a</button>`,
  ],
  [
    'details and dialog',
    `<details><summary id="closed">c</summary><a id="inside" href="#">x</a></details>
     <details open><summary id="open">o</summary><a id="shown" href="#">x</a></details>
     <dialog><button id="d">x</button></dialog><button id="end">e</button>`,
  ],
  [
    'radio groups',
    `<form><input type="radio" name="a" id="a1"><input type="radio" name="a" id="a2" checked>
     <input type="radio" name="b" id="b1"><input type="radio" name="b" id="b2"></form>
     <button id="end">e</button>`,
  ],
  [
    'form controls and editable content',
    `<input id="t"><select id="s"><option>x</option></select><textarea id="ta"></textarea>
     <span id="ce" contenteditable>edit</span><span id="cef" contenteditable="false">no</span>
     <button id="end">e</button>`,
  ],
];

/** Tab through the rendered fixture and collect the ids focus lands on, until it leaves the page. */
async function browserOrder(page: Page, html: string): Promise<string[]> {
  await page.setContent(`<!doctype html><html><body>${html}</body></html>`);
  await page.locator('body').focus();
  const seen: string[] = [];
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(() => {
      const active = document.activeElement;
      return active && active !== document.body ? active.id || `<${active.localName}>` : null;
    });
    if (id === null || seen.includes(id)) break;
    seen.push(id);
  }
  return seen;
}

test.describe('the engine matches the browser’s Tab order', () => {
  for (const [title, html] of FIXTURES) {
    test(title, async ({ page, browserName }) => {
      const engine = computeFocusOrder(parseHtml(html)).stops.map((stop) => attr(stop.node, 'id') ?? '');
      let expected = engine;
      // WebKit only tabs to links (and summaries) when the "tab to links" preference is on, which is
      // off by default, as in Safari. Compare the stops it does visit.
      if (browserName === 'webkit') {
        const root = parseHtml(html);
        const tags = new Map(
          computeFocusOrder(root).stops.map((stop) => [attr(stop.node, 'id') ?? '', stop.node.tag]),
        );
        const visited = await browserOrder(page, html);
        if (!visited.some((id) => ['a', 'summary'].includes(tags.get(id) ?? ''))) {
          expected = engine.filter((id) => !['a', 'summary'].includes(tags.get(id) ?? ''));
        }
        expect(visited).toEqual(expected);
        return;
      }
      expect(await browserOrder(page, html)).toEqual(expected);
    });
  }
});

test.describe('the tool', () => {
  test('renders the default example without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(route);
    await expect(page.locator('[data-focus-verdict]')).toHaveText(
      '7 Tab stops; 1 jumps ahead because of a positive tabindex',
    );
    await expect(page.locator('.focus-stop')).toHaveCount(7);
    await expect(page.locator('.focus-stop').first()).toContainText('link “Docs”');
    await context.close();
  });

  test('updates as you type and announces the result', async ({ page }) => {
    await page.goto(route);
    const input = page.locator('[data-focus-html]');
    await input.fill('<a href="/">Home</a><button>Go</button>');
    await expect(page.locator('[data-focus-verdict]')).toHaveText('2 Tab stops, in source order');
    await expect(page.locator('[data-focus-live]')).toHaveText('2 Tab stops, in source order.');
    await expect(page.locator('#focus-checks + p')).toContainText('No issues found');
  });

  test('rejects markup over 4 KB', async ({ page }) => {
    await page.goto(route);
    const input = page.locator('[data-focus-html]');
    await input.fill(`<p>${'x'.repeat(4200)}</p>`);
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-focus-output]')).toContainText('limited to 4 KB');
  });

  test('restores a shared link, and falls back on a broken one', async ({ page }) => {
    const encoded = encodeState({ v: SHARE_VERSION, html: '<button>Shared</button>' });
    if (!encoded.ok) throw new Error(encoded.error.message);
    await page.goto(`${route}?s=${encoded.value}`);
    await expect(page.locator('[data-focus-html]')).toHaveValue('<button>Shared</button>');
    await expect(page.locator('.focus-stop')).toHaveCount(1);

    await page.goto(`${route}?s=%%%`);
    await expect(page.locator('[data-focus-notice]')).toBeVisible();
    await expect(page.locator('.focus-stop')).toHaveCount(7);
  });

  test('passes axe in light and dark', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(route);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, scheme).toEqual([]);
    }
  });
});

test('Copy report works as the first interaction and keeps the page URL', async ({ page }) => {
  // No Clipboard API: the report is shown selected in a read-only field, in every engine.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto(route);
  // The controller loads on first interaction; this click must not be lost while it does.
  await page.getByRole('button', { name: 'Copy report' }).click();
  const field = page.getByLabel('Report in Markdown');
  await expect(field).toBeVisible();
  await expect(field).toBeFocused();
  const report = await field.inputValue();
  expect(report.startsWith('## Focus Order Trace report\n')).toBe(true);
  expect(report).toMatch(/Open this trace: http:\/\/localhost:\d+\/focus-order\/\?s=[\w-]+/);
  expect(report).toContain('### Checks and fixes');
  expect(new URL(page.url()).search).toBe('');
  await page.getByLabel('Your HTML').fill('<button>Save</button>');
  await expect(field).toBeHidden();
});
