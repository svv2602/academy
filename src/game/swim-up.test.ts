/** Up and down in the water (./swim.ts, the customer's «1 - да» of 2026-12-07): held - up to the top; let go - softly down. */
import { describe, expect, it } from 'vitest';
import { DIVE_SPEED, RISE_SPEED, SINK_LEAST, SWIM_TOP, swimRise, swimY } from './swim';

const BASE = 0.6;
const run = (rise: number, up: boolean, s: number) => { for (let t = 0; t < s - 1e-9; t += 0.05) rise = swimRise(rise, up, BASE, 0.05); return rise; };

describe('up and down in the water', () => {
  it('held: up at its pace, never over the top', () => {
    expect(run(0, true, 1)).toBeCloseTo(RISE_SPEED, 5);
    expect(run(0, true, 30)).toBeCloseTo(SWIM_TOP - BASE, 9);
  });
  it('let go: down to her height, quicker up high, softly near it; never below it', () => {
    const top = SWIM_TOP - BASE;
    const a = top - run(top, false, 0.5), b = 0.5 - run(0.5, false, 0.5);
    expect(a).toBeGreaterThan(b);
    expect(run(top, false, 20)).toBe(0);
    expect(run(0, false, 5)).toBe(0);
  });
  it('the same height at 20 frames a second as at 60, near enough', () => {
    let r20 = 0, r60 = 0;
    for (let i = 0; i < 20; i++) r20 = swimRise(r20, true, BASE, 1 / 20);
    for (let i = 0; i < 60; i++) r60 = swimRise(r60, true, BASE, 1 / 60);
    expect(Math.abs(r20 - r60)).toBeLessThan(1e-9);
  });
  it('her height: her rise over the floor, or her height over a top she is on when that is higher', () => {
    expect(swimY(0, 0, BASE, 2)).toBe(2.6);
    expect(swimY(3, 0, BASE, 2)).toBe(3.6);      // over a rock of 3 m: on it, not into it
    expect(swimY(3, 0, BASE, 5)).toBe(5.6);      // higher than it: over it
  });

  it('the button down held: quickly down to her height of swimming, softly at its end, over the button up', () => {
    let r = SWIM_TOP - BASE, fastest = 0, last = 0;
    for (let t = 0; t < 4; t += 1 / 60) {
      const next = swimRise(r, true, BASE, 1 / 60, true);
      const v = (r - next) * 60;
      fastest = Math.max(fastest, v); if (next > 0) last = v;
      r = next;
    }
    expect(r).toBe(0);
    expect(fastest).toBeCloseTo(DIVE_SPEED, 5);
    expect(fastest).toBeGreaterThan(5 * SINK_LEAST);   // much quicker than letting go
    expect(last).toBeLessThan(1);                      // the last bit is soft
    expect(swimRise(0, false, BASE, 1, true)).toBe(0);  // never under her height
  });
});
