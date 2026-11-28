import { describe, expect, it } from 'vitest';
import { HERO_PAIRS } from '../app/defaults';
import { buildDuel } from '../app/model';
import { calculate } from '../cascade/specificity';
import type { Specificity } from '../cascade/types';

/** The strongest specificity in a selector list, as the duel scores it. */
function score(selector: string): Specificity {
  const duel = buildDuel([selector, '*'], calculate);
  const best = duel.contenders[0]?.best;
  if (!best) throw new Error(`Invalid selector: ${selector}`);
  return best.value;
}

function duelOf(selectors: readonly string[]) {
  const duel = buildDuel(selectors, calculate);
  if (!duel.comparison) throw new Error(`Invalid pair: ${selectors.join(' vs ')}`);
  return {
    triples: duel.contenders.map((c) => c.best?.value),
    winner: duel.comparison.effectiveWinner,
    decidedBy: duel.comparison.decidedBy,
  };
}

describe('home hero pairs', () => {
  it('has three labelled pairs, and the first is still the card preview pair', () => {
    expect(HERO_PAIRS.map((p) => p.label)).toEqual([
      'IDs vs classes',
      '`:where()` adds nothing',
      '`:is()` takes its strongest',
    ]);
    expect(HERO_PAIRS[0].selectors).toEqual(['#nav .link', 'nav ul li a:hover']);
  });

  it('IDs vs classes: one ID beats any number of classes and types', () => {
    expect(duelOf(HERO_PAIRS[0].selectors)).toEqual({
      triples: [
        [1, 1, 0],
        [0, 1, 4],
      ],
      winner: 0,
      decidedBy: 'a',
    });
  });

  it(':where() adds nothing: the wrapped ID scores zero, so the outcome flips', () => {
    const [wrapped, rival] = HERO_PAIRS[1].selectors;
    expect(duelOf(HERO_PAIRS[1].selectors)).toEqual({
      triples: [
        [0, 1, 0],
        [0, 1, 1],
      ],
      winner: 1,
      decidedBy: 'c',
    });
    expect(score(':where(#nav)')).toEqual([0, 0, 0]);
    // Unwrapped, the same ID would win.
    expect(duelOf([wrapped.replace(':where(#nav)', '#nav'), rival]).winner).toBe(0);
  });

  it(':is() takes its strongest: it scores as its ID argument, not its class', () => {
    const [list, rival] = HERO_PAIRS[2].selectors;
    expect(duelOf(HERO_PAIRS[2].selectors)).toEqual({
      triples: [
        [1, 0, 1],
        [0, 2, 1],
      ],
      winner: 0,
      decidedBy: 'a',
    });
    expect(score(list)).toEqual(score('#nav a'));
    // With only its weaker argument it would lose.
    expect(duelOf([':is(.menu) a', rival]).winner).toBe(1);
  });
});
