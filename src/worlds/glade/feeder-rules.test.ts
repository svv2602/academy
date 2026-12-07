import { describe, expect, it } from 'vitest';
import { FILL_MAX, HOLD_MAX, canFill, eat, feederFor, feedersOf, fill, type Feed } from './feeder-rules';

describe('the feeders of the plot', () => {
  it('a fill: one crop of each plant in the store, FILL_MAX at most, taken from the store; nothing to fill - nothing moved', () => {
    const feed: Feed = {}, crops: Feed = { carrot: 2, pumpkin: 1, sunflower: 1, strawberry: 3, blueberry: 1 };
    expect(fill(feed, crops)).toEqual(['carrot', 'pumpkin', 'sunflower', 'strawberry']);
    expect(FILL_MAX).toBe(4);
    expect(feed).toEqual({ carrot: 1, pumpkin: 1, sunflower: 1, strawberry: 1 });
    expect(crops).toEqual({ carrot: 1, strawberry: 2, blueberry: 1 });
    expect(canFill({}, {})).toBe(false);
    expect(fill({}, {})).toEqual([]);
    expect(canFill({ carrot: HOLD_MAX }, { carrot: 3 })).toBe(false);
  });
  it('an animal eats one of its plant from the nearest feeder holding it; empty - the feeder is gone from the field', () => {
    const at = (x: number, z: number) => ({ x, z });
    const f: Record<string, Feed> = { '0,0': { carrot: 1 }, '5,5': { carrot: 2, pumpkin: 1 } };
    expect(feederFor('carrot', f, { x: 1, z: 1 }, at)).toBe('0,0');
    expect(feederFor('pumpkin', f, { x: 1, z: 1 }, at)).toBe('5,5');
    expect(feederFor('raspberry', f, { x: 1, z: 1 }, at)).toBeNull();
    expect(eat(f, '0,0', 'carrot')).toBe(true);
    expect(f['0,0']).toBeUndefined();
    expect(eat(f, '0,0', 'carrot')).toBe(false);
  });
  it('the field: a damaged one is none, bad cells and counts dropped', () => {
    for (const bad of [null, 7, 'x', []]) expect(feedersOf({ feeder: bad })).toEqual({});
    expect(feedersOf({ feeder: { '1,2': { carrot: 2, rose: 1, pumpkin: -1, sunflower: 1.5 }, 'x': { carrot: 1 }, '3,3': {} } })).toEqual({ '1,2': { carrot: 2 } });
  });
});
