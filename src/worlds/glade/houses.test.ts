import { describe, expect, it } from 'vitest';
import { emptyGrid, put } from '../../game/build/grid';
import { AT_DOOR, cellWorld, cropBy, doorOf, housesOf, lodge } from './houses';
import { HOMES } from './visitor-rules';
import type { BedState } from './plot-rules';

const bed = (plant: BedState['plant']): BedState => ({ plant, steps: 1, day: '2026-12-07' });

describe('who lives in a little house of the plot', () => {
  it('the houses on the ground, their doors by their turn', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 2, 2, 'pethouse_rose', 1); put(g, 5, 5, 'floor'); put(g, 5, 5, 'pethouse');
    expect(housesOf(g)).toEqual([{ x: 2, z: 2, rot: 1 }]);       // the one on a floor is no home
    const d = doorOf({ x: 2, z: 2, rot: 1 }), m = cellWorld(2, 2);
    expect(d.x).toBeCloseTo(m.x + AT_DOOR); expect(d.z).toBeCloseTo(m.z); expect(d.facing).toBeCloseTo(Math.PI / 2);
  });
  it('its plant\'s crop by the house: a bed of it on a side (not a corner), or that crop in the store', () => {
    const h = { x: 3, z: 3, rot: 0 };
    expect(cropBy(h, 'carrot', { '4,3': bed('carrot') }, {})).toBe(true);
    expect(cropBy(h, 'carrot', { '4,4': bed('carrot') }, {})).toBe(false);
    expect(cropBy(h, 'carrot', { '3,2': bed('pumpkin') }, {})).toBe(false);
    expect(cropBy(h, 'carrot', {}, { carrot: 1 })).toBe(true);
    expect(cropBy(h, 'carrot', {}, { carrot: 0 })).toBe(false);
  });
  it('one house one animal: in their order each takes the nearest free house with its crop; the rest stand empty', () => {
    const houses = [{ x: 7, z: 2, rot: 0 }, { x: 0, z: 2, rot: 0 }, { x: 4, z: 6, rot: 0 }];
    const beds = { '6,2': bed('carrot'), '1,2': bed('carrot') };
    const who = lodge([
      { id: 'rabbit', plant: 'carrot', home: HOMES.rabbit },
      { id: 'mouse', plant: 'pumpkin', home: HOMES.mouse },
      { id: 'fawn', plant: 'raspberry', home: { x: -10, z: 4 } },
      { id: 'nobody', plant: null, home: { x: 0, z: 0 } },
    ], houses, beds, { raspberry: 2 });
    expect(who.rabbit).toEqual({ x: 7, z: 2, rot: 0 });           // the rabbit's place is on the east side
    expect(who.mouse).toBeUndefined();                             // no pumpkin by any house
    expect(who.fawn).toEqual({ x: 0, z: 2, rot: 0 });              // raspberries in the store: any free house, the nearest
    expect(who.nobody).toBeUndefined();
    const second = lodge([{ id: 'rabbit', plant: 'carrot', home: HOMES.rabbit }, { id: 'tit', plant: 'carrot', home: HOMES.tit }], [houses[0]], beds, {});
    expect(Object.keys(second)).toEqual(['rabbit']);               // one house: the first in the order
  });
});
