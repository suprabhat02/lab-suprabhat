import { expect, test } from '@playwright/test';

const route = '/popover-wiring/';
const example = '<button popovertarget="notes">Notes</button><aside id="notes" popover>Saved notes</aside>';

test('static example, references and OG image work with scripts off', async ({ browser, request }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 800 },
  });
  try {
    const page = await context.newPage();
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Popover checker: which button opens what?',
    );
    const table = page.getByRole('table', { name: 'Invoker connections in source order' });
    await expect(table.getByRole('row').nth(1)).toBeVisible();
    await expect(page.locator('[data-finding]').first()).toBeVisible();
    await expect(
      page.getByRole('table', { name: 'Button commands and native effects' }).getByRole('row'),
    ).toHaveCount(8);
    await expect(page.locator('.wiring-diagram')).toHaveAttribute('aria-hidden', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const image = await request.get('/og/popover-wiring.png');
    expect(image.headers()['content-type']).toContain('image/png');
    const png = await image.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  } finally {
    await context.close();
  }
});

test('keyboard edits and shares without mounting the input or fetching its resources', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('never-load-resource')) requests.push(req.url());
  });
  await page.goto(route);
  const input = page.getByLabel('Your HTML');
  await input.focus();
  await input.fill(example + '<img id="paste-only" src="/never-load-resource.png">');
  await expect(page.locator('#wire-report tbody tr')).toHaveCount(1);
  await expect(page.locator('#wire-report tbody tr')).toContainText('Notes');
  await expect(page.locator('#paste-only')).toHaveCount(0);
  expect(new URL(page.url()).search).toBe('');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/[?]s=/);
  await page.reload();
  await expect(input).toHaveValue(example + '<img id="paste-only" src="/never-load-resource.png">');
  expect(requests).toEqual([]);
});

test('oversize links show an explicit error; invalid edits clear stale answers', async ({ page }) => {
  const oversized = Buffer.from(JSON.stringify({ v: 1, html: 'a'.repeat(4097) })).toString('base64url');
  const response = await page.goto(`${route}?s=${oversized}`);
  expect(response?.status()).toBe(200);
  await expect(page.locator('[data-wire-notice]')).toBeVisible();
  await expect(page.locator('[data-wire-notice]')).toContainText('default example');
  const input = page.getByLabel('Your HTML');
  await input.fill('x'.repeat(4097));
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#wire-status')).toContainText('4 KB');
  await expect(page.locator('#wire-report table')).toHaveCount(0);
  await input.fill(example);
  await expect(page.locator('#wire-report table')).toHaveCount(1);
});

test('the editor does not cover the findings when following a desktop result link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(route);
  await page.getByRole('link', { name: 'Findings', exact: true }).click();
  await expect(page.locator('#wiring-findings')).toBeInViewport();
  await expect
    .poll(() =>
      page.locator('#wiring-findings').evaluate((heading) => {
        const box = heading.getBoundingClientRect();
        return heading.contains(document.elementFromPoint(box.left + 4, box.top + box.height / 2));
      }),
    )
    .toBe(true);
});

test('Copy report gives Markdown with the map, a link back and no URL change', async ({ page }) => {
  // Without the Clipboard API the report is shown in a selected, read-only field: the same text in
  // every engine, and the path people without clipboard permission get.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto(route);
  await page.getByLabel('Your HTML').fill(example);
  await page.getByRole('button', { name: 'Copy report' }).click();
  const text = page.getByLabel('Report in Markdown');
  await expect(text).toBeVisible();
  await expect(text).toBeFocused();
  const report = await text.inputValue();
  expect(report.startsWith('## Popover Wiring Map report\n')).toBe(true);
  expect(report).toMatch(/Open this map: http:\/\/localhost:\d+\/popover-wiring\/\?s=[\w-]+/);
  expect(report).toContain('| 1 | Notes');
  await expect(page.locator('#wire-copy-status')).toHaveText('Select and copy the report below.');
  expect(new URL(page.url()).search).toBe('');
  await page.getByLabel('Your HTML').fill(example + ' ');
  await expect(text).toBeHidden();
});

test('Copy report works as the first interaction', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto(route);
  await page.getByRole('button', { name: 'Copy report' }).click();
  await expect(page.getByLabel('Report in Markdown')).toBeVisible();
  expect(await page.getByLabel('Report in Markdown').inputValue()).toMatch(/^## Popover Wiring Map report\n/);
});
