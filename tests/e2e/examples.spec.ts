import { expect, test } from '@playwright/test';
import { EXAMPLES as AUDIT } from '../../src/lib/audit/examples';
import { EXAMPLES as ACCNAME } from '../../src/lib/accname/examples';
import { EXAMPLES as FOCUS } from '../../src/lib/focusorder/examples';
import { EXAMPLES as INVOKERS } from '../../src/lib/invokers/examples';
import { EXAMPLES as DUEL, exampleSelectors } from '../../src/lib/app/examples';

// Each example is a share link: following it must load exactly that input into the tool.
const textareaTools = [
  { route: '/focus-order/', examples: FOCUS, field: 'Your HTML' },
  { route: '/accessible-name/', examples: ACCNAME, field: 'Your HTML' },
  { route: '/stylesheet-audit/', examples: AUDIT, field: 'Your CSS' },
  { route: '/popover-wiring/', examples: INVOKERS, field: 'Your HTML' },
];

for (const tool of textareaTools) {
  test(`${tool.route} lists its examples and each loads its input`, async ({ page }) => {
    await page.goto(tool.route);
    const list = page.getByRole('list', { name: 'Try an example' });
    await expect(list.getByRole('link')).toHaveText(tool.examples.map((example) => example.label));
    const last = tool.examples.at(-1);
    if (!last) throw new Error('no examples');
    await list.getByRole('link', { name: last.label }).click();
    await expect(page).toHaveURL(/\?s=/);
    await expect(page.getByLabel(tool.field, { exact: true })).toHaveValue(last.input);
  });
}

test('/specificity/ loads a duel example in place', async ({ page }) => {
  await page.goto('/specificity/');
  const list = page.getByRole('list', { name: 'Try an example' });
  await expect(list.getByRole('link')).toHaveText(DUEL.map((example) => example.label));
  const example = DUEL[0];
  if (!example) throw new Error('no examples');
  await list.getByRole('link', { name: example.label }).click();
  const selectors = exampleSelectors(example);
  for (const [i, selector] of selectors.entries()) {
    await expect(page.locator(`[data-selector="${i}"]`)).toHaveValue(selector);
  }
  await expect(page.locator('[data-verdict]')).toContainText(`${selectors[1]} wins`);
});
