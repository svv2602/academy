/**
 * The harvest of the glade (./harvest.ts): a ripe bed is picked into the store and taken away, an unripe one is not; the
 * first crop of a plant is marked once; feeding takes from the store; broken fields read empty.
 */
import { describe, expect, it } from 'vitest';
import { cropsOf, firstsOf, pick, take } from './harvest';
import type { BedState } from './plot-rules';

const bed = (plant: BedState['plant'], steps: number): BedState => ({ plant, steps, day: '2026-12-06' });

describe('the harvest of the glade', () => {
  it('a ripe bed: one crop into the store, the bed gone, its first day marked once', () => {
    const ws: Record<string, unknown> = {}, beds = { '1,1': bed('carrot', 2), '2,1': bed('carrot', 2), '3,1': bed('pumpkin', 1) };
    expect(pick(ws, beds, 1, 1, '2026-12-07')).toEqual({ plant: 'carrot', first: true });
    expect(pick(ws, beds, 2, 1, '2026-12-08')).toEqual({ plant: 'carrot', first: false });
    expect(ws.crops).toEqual({ carrot: 2 });
    expect(ws.first).toEqual({ carrot: '2026-12-07' });
    expect(Object.keys(beds)).toEqual(['3,1']);
  });
  it('nothing ripe, nothing there: nothing changes', () => {
    const ws: Record<string, unknown> = {}, beds = { '3,1': bed('pumpkin', 1) };
    expect(pick(ws, beds, 3, 1, 'd')).toBeNull();
    expect(pick(ws, beds, 5, 5, 'd')).toBeNull();
    expect(beds['3,1'].steps).toBe(1);
  });
  it('feeding takes one from the store; none - false', () => {
    const ws: Record<string, unknown> = { crops: { carrot: 2 } };
    expect([take(ws, 'carrot'), take(ws, 'carrot'), take(ws, 'carrot')]).toEqual([true, true, false]);
    expect(ws.crops).toEqual({});
  });
  it('broken fields read empty; wrong values dropped, the rest kept', () => {
    expect(cropsOf({ crops: [1] })).toEqual({});
    expect(cropsOf({ crops: { carrot: 2, pumpkin: -1, sunflower: 1.5, x: 'a' } })).toEqual({ carrot: 2 });
    expect(firstsOf({ first: 'x' })).toEqual({});
    expect(firstsOf({ first: { carrot: '2026-12-06', pumpkin: 3 } })).toEqual({ carrot: '2026-12-06' });
  });
});
