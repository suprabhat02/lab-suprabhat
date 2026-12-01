import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { analyze } from '../../src/lib/invokers/model';
import { FIXTURES } from '../fixtures/invokers/cases';
import type { Effect, State } from '../fixtures/invokers/cases';

type Observations = Record<string, State>;
interface NativeEvent {
  type: string;
  target: string;
  trusted: boolean;
  command?: string;
  source?: string;
}
declare global {
  interface Window {
    invokerOracleEvents: NativeEvent[];
  }
}

// Probe labels distinguish duplicate IDs, including targets in different trees.
async function observe(page: Page): Promise<Observations> {
  return page.locator('[data-probe]').evaluateAll((targets) =>
    Object.fromEntries(
      targets.map((el) => {
        const state: State = el.matches(':popover-open')
          ? 'popover'
          : el.matches(':modal')
            ? 'modal'
            : el instanceof HTMLDialogElement && el.open
              ? 'nonmodal'
              : el.hasAttribute('popover') || el instanceof HTMLDialogElement
                ? 'closed'
                : 'plain';
        return [el.getAttribute('data-probe') || el.id, state];
      }),
    ),
  );
}

function project(before: Observations, key: string, effect: Effect): Observations {
  const after = { ...before };
  switch (effect) {
    case 'show-popover':
      after[key] = 'popover';
      break;
    case 'hide-popover':
      after[key] = 'closed';
      break;
    case 'toggle-popover':
      after[key] = before[key] === 'popover' ? 'closed' : 'popover';
      break;
    case 'show-modal':
      if (before[key] === 'closed') after[key] = 'modal';
      break;
    case 'close':
    case 'request-close':
      after[key] = 'closed';
      break;
    case 'event':
    case 'none':
      break;
  }
  return after;
}

async function instrument(page: Page) {
  await page.locator('[data-probe], form').evaluateAll((targets) => {
    const journal: NativeEvent[] = [];
    window.invokerOracleEvents = journal;
    for (const el of targets) {
      for (const type of ['command', 'interest', 'cancel', 'submit', 'reset']) {
        el.addEventListener(type, (event) => {
          if (event.target !== el) return;
          if (event.type === 'submit') event.preventDefault(); // Observe submission without navigating away.
          const entry: NativeEvent = {
            type,
            target: el.getAttribute('data-probe') || el.id,
            trusted: event.isTrusted,
          };
          if ('command' in event && typeof event.command === 'string') {
            entry.command = event.command.startsWith('--') ? event.command : event.command.toLowerCase();
          }
          if ('source' in event && event.source instanceof Element) entry.source = event.source.id;
          journal.push(entry);
        });
      }
    }
  });
}

async function pointerAt(page: Page, locator: Locator) {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error('Expected a rendered pointer target');
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

const readEvents = (page: Page) => page.evaluate(() => window.invokerOracleEvents);
const twoFrames = (page: Page) =>
  page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );

// Server-free invocation: npx playwright test -c tests/e2e invokers-oracle --browser all
test.describe('native invoker oracle (test-owned markup only)', () => {
  for (const fixture of FIXTURES) {
    test(fixture.title, async ({ page, browserName }, testInfo) => {
      const result = analyze(fixture.html);
      if (!result.ok) throw new Error(result.error.message);
      const { rows, findings, targets } = result.value;
      if (fixture.finding) {
        const [code, severity] = fixture.finding;
        expect(findings).toContainEqual(expect.objectContaining({ code, severity }));
      }
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        * { interest-delay: 0s; }
        #child:popover-open { inset: auto 2rem 2rem auto; }
        #outside { position: fixed; bottom: 8px; left: 8px; }
      </style><body>${fixture.html}<span id="outside">Outside</span></body>`);
      await instrument(page);
      for (const id of fixture.dormant ?? []) {
        expect(rows.filter((row) => row.invokerId === id && row.effect !== 'none')).toEqual([]);
        await expect(page.locator(`#${id}`)).toHaveCount(0);
      }

      for (const step of fixture.steps) {
        if (step.kind === 'dismiss') {
          if (step.via === 'escape') await page.keyboard.press('Escape');
          else await pointerAt(page, page.locator(`#${step.via}`)); // Outside modal dialogs, this hits the backdrop.
          await twoFrames(page);
          await expect.poll(() => observe(page)).toMatchObject(step.states);
          continue;
        }

        const candidates = rows.filter((row) => row.invokerId === step.id && row.method === step.method);
        expect(candidates, `analysis row for #${step.id} ${step.method}`).toHaveLength(1);
        const row = candidates[0];
        if (!row) throw new Error('Missing invoker row');
        expect(row.effect, 'listener-free, standard prediction').toBe(step.effect);
        const invoker = page.locator(`#${step.id}`);
        expect(row.target).toBe(await invoker.getAttribute(step.method));
        if (step.name !== undefined) {
          expect(row.name).toBe(step.name);
          await expect(invoker).toHaveAccessibleName(step.name);
        }

        const nativeTarget = await invoker.evaluate((el, method) => {
          const root = el.getRootNode();
          if (!(root instanceof ShadowRoot || root instanceof Document))
            throw new Error('Fixture is detached');
          const target = root.getElementById(el.getAttribute(method) ?? '');
          if (!target) return null;
          const parent = target.parentElement?.closest('[popover],dialog');
          return {
            key: target.getAttribute('data-probe') || target.id,
            label: `#${target.id}`,
            parent: parent ? `#${parent.id}` : null,
            mode: target.popover ?? (target instanceof HTMLDialogElement ? 'dialog' : 'element'),
          };
        }, step.method);
        const descriptor = targets.find((target) => target.key === row.targetKey);
        expect(descriptor?.label ?? null).toBe(nativeTarget?.label ?? null);
        expect(descriptor?.mode ?? null).toBe(nativeTarget?.mode ?? null);
        expect(targets.find((target) => target.key === descriptor?.parent)?.label ?? null).toBe(
          nativeTarget?.parent ?? null,
        );
        const key = nativeTarget?.key ?? row.target;
        if (step.probe) {
          expect(key).toBe(step.probe);
          expect(row.targetKey).toBe(targets.find((target) => target.label === nativeTarget?.label)?.key);
        }
        const before = await observe(page);
        let expected = project(before, key, row.effect);
        await page.evaluate(() => {
          window.invokerOracleEvents.length = 0;
        });
        if (step.cancel) {
          await page.locator(`[id="${row.target}"]`).evaluate((el, type) => {
            el.addEventListener(type, (event) => event.preventDefault(), { once: true });
          }, step.cancel);
          expected = before;
        }
        const hover = step.method === 'interestfor';
        const unsupported = hover && browserName !== 'chromium';
        if (hover) {
          expect(await invoker.evaluate((el) => 'interestForElement' in el)).toBe(!unsupported);
          // Areas can have zero layout bounds even when hit testing the visible map works.
          const hitTarget = step.hoverImage ? page.locator(`#${step.hoverImage}`) : invoker;
          await hitTarget.hover();
          if (!step.hoverImage) expect(await invoker.evaluate((el) => el.matches(':hover'))).toBe(true);
          if (unsupported) {
            expected = before;
            testInfo.annotations.push({
              type: 'unsupported',
              description: `${browserName}: no interestForElement or hover activation`,
            });
          }
        } else if (step.point) {
          // A real pointer attempt; Locator.click() correctly refuses disabled/inert controls.
          await pointerAt(page, invoker);
        } else {
          await invoker.click();
        }

        if (step.chromiumInvalidCommandFallback && browserName === 'chromium') {
          // Measured Dec 2026: only this resolved-but-invalid case falls through in Chromium.
          // The assertion above still requires the standard 'none' prediction on all engines.
          const fallback = await invoker.getAttribute('popovertarget');
          if (!fallback) throw new Error('Missing divergence probe');
          expected = project(before, fallback, 'toggle-popover');
          testInfo.annotations.push({
            type: 'known-divergence',
            description: 'Chromium: invalid command falls through to popovertarget',
          });
        }
        await twoFrames(page);
        await expect
          .poll(() => observe(page), {
            message: `actual state after #${step.id} ${step.method} (was ${JSON.stringify(before)})`,
          })
          .toEqual(expected);

        const eventType = hover ? 'interest' : step.method === 'commandfor' ? 'command' : null;
        if (eventType) {
          const matching = async () => (await readEvents(page)).filter((event) => event.type === eventType);
          if (unsupported || row.effect === 'none') {
            expect(await matching()).toEqual([]);
          } else {
            await expect.poll(matching).toMatchObject([
              {
                type: eventType,
                target: key,
                trusted: true,
                source: step.id,
                ...(eventType === 'command' ? { command: row.action } : {}),
              },
            ]);
          }
        }
        const events = await readEvents(page);
        if (step.cancel)
          expect(events).toEqual(
            expect.arrayContaining([expect.objectContaining({ type: step.cancel, trusted: true })]),
          );
        if (step.formEvent) {
          expect(
            events.filter((e) => e.type === 'reset' || e.type === 'submit').map((e) => [e.type, e.trusted]),
          ).toEqual(step.formEvent === 'neither' ? [] : [[step.formEvent, true]]);
        }
      }
    });
  }
});
