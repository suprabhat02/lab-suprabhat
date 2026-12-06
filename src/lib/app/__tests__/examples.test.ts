import { describe, expect, it } from 'vitest';
import { calculate } from '../../cascade/specificity';
import { encodeState } from '../../cascade/share';
import { DEFAULT_INPUTS } from '../defaults';
import { EXAMPLES, exampleSelectors } from '../examples';
import { buildDuel } from '../model';

const duel = (id: string) => {
  const example = EXAMPLES.find((e) => e.id === id);
  if (!example) throw new Error(id);
  return buildDuel(exampleSelectors(example), calculate);
};

describe('specificity examples', () => {
  it('lets the single ID win', () => {
    const model = duel('id-beats-classes');
    expect(model.comparison?.effectiveWinner).toBe(1);
    expect(model.comparison?.decidedBy).toBe('a');
  });

  it('lets a bare type selector beat :where()', () => {
    expect(duel('where-zero').contenders[0]?.best?.value).toEqual([0, 0, 0]);
    expect(duel('where-zero').comparison?.effectiveWinner).toBe(1);
  });

  it('gives :is() its ID weight', () => {
    expect(duel('is-heaviest').contenders[0]?.best?.value).toEqual([1, 0, 1]);
    expect(duel('is-heaviest').comparison?.effectiveWinner).toBe(0);
  });

  it('breaks the tie by order', () => {
    const model = duel('tie-order');
    expect(model.comparison?.winner).toBe('tie');
    expect(model.comparison?.effectiveWinner).toBe(1);
  });

  it('every example is a valid share state', () => {
    for (const example of EXAMPLES) {
      const state = {
        v: 1 as const,
        mode: 'anatomy' as const,
        inputs: { ...DEFAULT_INPUTS, selectors: exampleSelectors(example) },
      };
      expect(encodeState(state).ok).toBe(true);
    }
  });
});
