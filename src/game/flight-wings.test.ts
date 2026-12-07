/** Flight on bought wings (./flight-wings.ts): which wings fly, how high, the rise, the glide, the settle. */
import { describe, expect, it } from 'vitest';
import { DIVE, GLIDE, OTHER_CEILING, OWN_CEILING, RISE, SETTLE, ceilingOf, flies, flightStep, type Air } from './flight-wings';

const run = (a: Air, held: boolean, relief: number, ceiling: number, seconds: number, settle = false) => {
  let s = a;
  for (let t = 0; t < seconds; t += 1 / 60) s = flightStep(s, held, relief, ceiling, 1 / 60, settle);
  return s;
};

describe('flight on bought wings', () => {
  it('the free petals and no wings only jump; bought wings fly', () => {
    expect(flies(null)).toBe(false);
    expect(flies(undefined)).toBe(false);
    expect(flies('wings_petals')).toBe(false);
    expect(flies('wings_butterfly')).toBe(true);
  });

  it('wings of the world lift to 6 m, of another to 4 m; the hub and the glade - 6 m for any', () => {
    expect(ceilingOf('wings_butterfly', 'fairy')).toBe(OWN_CEILING);
    for (const w of ['forest', 'sweet', 'sky']) expect(ceilingOf('wings_butterfly', w)).toBe(OTHER_CEILING);
    for (const w of ['hub', 'glade']) expect(ceilingOf('wings_butterfly', w)).toBe(OWN_CEILING);
    expect(ceilingOf('wings_petals', 'hub')).toBe(0);
    expect(OWN_CEILING).toBe(6); expect(OTHER_CEILING).toBe(4);
  });

  it('held, she rises to the ceiling over the relief and hovers there, never above it', () => {
    let s: Air = { y: 1, vy: 6 }, top = 0;
    for (let t = 0; t < 8; t += 1 / 60) { s = flightStep(s, true, 1, 6, 1 / 60); top = Math.max(top, s.y); }
    expect(top).toBeLessThanOrEqual(7 + 1e-9);
    expect(s.y).toBeGreaterThan(6.9);
    expect(Math.abs(s.vy)).toBeLessThan(0.05);
    // a frame of a slow machine (0.05 s) never pushes her through it either
    expect(run({ y: 6.95, vy: RISE }, true, 1, 6, 2).y).toBeLessThanOrEqual(7);
  });

  it('the ceiling is over the relief, not over a roof: on a 3 m roof she still reaches only relief + ceiling', () => {
    expect(run({ y: 3, vy: 0 }, true, 0, 4, 10).y).toBeLessThanOrEqual(4 + 1e-9);
  });

  it('let go, she glides down slowly - much slower than a jump\'s fall', () => {
    const s = run({ y: 6, vy: 0 }, false, 0, 6, 1.5);
    expect(s.vy).toBeLessThan(0);
    expect(s.vy).toBeGreaterThan(-GLIDE - 1e-6);
    expect(s.y).toBeGreaterThan(4);   // a fall of 17 m/s² would have dropped her 19 m
  });

  it('a scene, a talk or a task: she comes down quickly, still no fall', () => {
    const s = run({ y: 6, vy: 0 }, true, 0, 6, 1, true);
    expect(s.vy).toBeLessThan(-GLIDE);
    expect(s.vy).toBeGreaterThan(-SETTLE - 1e-6);
  });

  it('a jump\'s upward speed fades into the rise, not cut', () => {
    const s = flightStep({ y: 0.5, vy: 6.4 }, true, 0, 6, 1 / 60);
    expect(s.vy).toBeGreaterThan(RISE);
    expect(s.vy).toBeLessThan(6.4);
  });

  it('the button down held: down at DIVE - quicker than the glide, slower than a fall; it wins over the button up', () => {
    let s: Air = { y: 6, vy: 0 };
    for (let t = 0; t < 1.5; t += 1 / 60) s = flightStep(s, true, 0, 6, 1 / 60, false, true);
    expect(s.vy).toBeLessThan(-GLIDE);
    expect(s.vy).toBeGreaterThan(-DIVE - 1e-6);
    expect(s.y).toBeLessThan(6 - GLIDE * 1.5);
    expect(DIVE).toBe(3);
  });
});
