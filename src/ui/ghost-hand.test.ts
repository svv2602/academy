import { describe, expect, it } from 'vitest';
import { HAND, freshHand, handStep } from './ghost-hand';

/** Frames of 0.1 s; returns the seconds at which the hand starts and stops being drawn. */
function run(s = freshHand(), seconds = 30, calm = (_t: number) => true, touchAt = Infinity) {
  const spans: [number, number][] = [];
  let was = false;
  for (let t = 0.1; t <= seconds + 1e-9; t += 0.1) {
    const on = handStep(s, 0.1, calm(t), Math.abs(t - touchAt) < 0.05);
    if (on && !was) spans.push([Math.round(t * 10) / 10, NaN]);
    if (!on && was) spans[spans.length - 1][1] = Math.round(t * 10) / 10;
    was = on;
  }
  return spans;
}

describe('the hand that shows how to walk', () => {
  it('comes after five seconds with no touch, shows twice, then never again', () => {
    const spans = run();
    expect(spans).toHaveLength(HAND.repeats);
    expect(spans[0][0]).toBeCloseTo(HAND.waitS, 0);
    expect(spans[1][0] - spans[0][1]).toBeCloseTo(HAND.gapS, 0);
  });

  it('a touch before it comes keeps it away for good; a touch while it shows ends it', () => {
    expect(run(freshHand(), 30, () => true, 3)).toEqual([]);
    const spans = run(freshHand(), 30, () => true, 6);
    expect(spans).toHaveLength(1);
    expect(spans[0][1]).toBeLessThan(6.5);
  });

  it('waits while the screen is not hers', () => {
    const spans = run(freshHand(), 30, (t) => t > 10);
    expect(spans[0][0]).toBeGreaterThan(10 + HAND.waitS - 0.3);
  });
});
