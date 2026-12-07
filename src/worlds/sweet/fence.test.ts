/** Imbir's fence (./fence.ts): when the case is due, what is kept, which planks fit, where it stands. */
import { describe, expect, it } from 'vitest';
import { BEAUTY, BITTEN_PAIR, FENCE, GIVE_UP, LOOK_AT, PLANKS, fenceDue, fits, givenUp, plankAt, windowsOf, windowsValue, type Phase } from './fence';
import { HOUSE } from './layout';

describe('Imbir and the case of the bitten fence', () => {
  it('due once his chain is done, until her windows are in the fence; a damaged mark - due again', () => {
    expect(fenceDue(false, null)).toBe(false);
    expect(fenceDue(true, null)).toBe(true);
    expect(fenceDue(true, '1,4')).toBe(false);
    for (const bad of ['', 'x', '1,1', '9', '-1', '1.5', '2,,3']) expect(fenceDue(true, bad), bad).toBe(true);
  });
  it('the windows kept as the numbers of their planks, in order; a damaged value - none', () => {
    expect(windowsOf(null)).toBeNull();
    expect(windowsOf('6,1,4')).toEqual([1, 4, 6]);
    expect(windowsOf('8')).toEqual([]);
    expect(windowsValue([6, 0, 3])).toBe('0,3,6');
    expect(windowsOf(windowsValue(Array.from({ length: PLANKS }, (_, i) => i)))).toHaveLength(PLANKS);
  });
  it('only the pair of bites makes a round window, either way round; the one bitten for beauty fits none', () => {
    const [a, b] = BITTEN_PAIR;
    expect(fits(a, b)).toBe(true); expect(fits(b, a)).toBe(true);
    expect(fits(a, BEAUTY)).toBe(false); expect(fits(BEAUTY, b)).toBe(false); expect(fits(a, a)).toBe(false);
    expect(b - a).toBe(1);                                          // side by side: their bites face each other
  });
  it('the fence before his house, toward him; its button before it; walked far before the windows - the scene starts over', () => {
    expect(FENCE.z).toBeLessThan(HOUSE.z - HOUSE.d / 2);
    expect(plankAt(0).x).toBeCloseTo(FENCE.x0);
    expect(Math.abs((plankAt(0).x + plankAt(PLANKS - 1).x) / 2 - HOUSE.x)).toBeLessThan(0.01);
    expect(LOOK_AT.z).toBeLessThan(FENCE.z);
    const far = { x: LOOK_AT.x + GIVE_UP + 1, z: LOOK_AT.z };
    for (const p of ['ask', 'try', 'nose', 'own', 'windows'] as Phase[]) expect(givenUp(p, far), p).toBe(true);
    for (const p of ['idle', 'cookie', 'done'] as Phase[]) expect(givenUp(p, far), p).toBe(false);
  });
});
