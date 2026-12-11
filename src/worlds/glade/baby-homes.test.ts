/** The babies' places on the glade (./baby-homes.ts, PLAY-69): their own, clear; three in a pen, in the order saved. */
import { describe, expect, it } from 'vitest';
import { babyHomeProblems, BABY_HOMES, seatsOf } from './baby-homes';

describe('the babies on the glade', () => {
  it('each has a place of its own, clear of the plot, the ways, the guests, the pets and each other', () => {
    expect(babyHomeProblems()).toEqual([]);
  });
  it('no pen: each at its place; a pen: the first three in it, the others at their places; two pens: three and two', () => {
    const five = ['leveret', 'seal', 'gull', 'marmot', 'fennec'];
    expect(Object.values(seatsOf(five, [])).every((s) => !s.inPen)).toBe(true);
    expect(seatsOf(['gull'], []).gull).toMatchObject(BABY_HOMES.gull);
    const one = seatsOf(five, [{ x: 2, z: 3 }]);
    expect(five.map((id) => one[id].inPen)).toEqual([true, true, true, false, false]);
    for (const id of five.slice(0, 3)) expect(Math.hypot(one[id].x - 2, one[id].z - 3)).toBeLessThan(0.4);
    const two = seatsOf(five, [{ x: 2, z: 3 }, { x: -2, z: 3 }]);
    expect(five.every((id) => two[id].inPen)).toBe(true);
    expect(seatsOf(['axolotl'], [])).toEqual({});
  });
});
