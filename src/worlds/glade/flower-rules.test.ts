/**
 * The flowerbeds of «Моя галявина» grow by the days of her visits (PLAY-66, ./flower-rules.ts): a step on her first visit
 * of a new day, one step however far the clock went forward, nothing taken and nothing given when it went back; a bed put
 * is noted as it is, one taken away forgotten; a damaged field reads as beds just put, never as an error.
 */
import { describe, expect, it } from 'vitest';
import { FLOWER_STEPS, growFlowers, nextFlowerDay, readFlowers, syncFlowers, type FlowerState } from './flower-rules';

const bed = (steps: number, day: string): FlowerState => ({ steps, day });

describe('the flowerbeds of the glade grow by the days (PLAY-66)', () => {
  it('a step on the first visit of a new day, none on a second visit that day', () => {
    const f = { '1,2,0': bed(0, '2026-12-06') };
    expect(growFlowers(f, '2026-12-06')).toBe(false);
    expect(f['1,2,0']).toEqual(bed(0, '2026-12-06'));
    expect(growFlowers(f, '2026-12-07')).toBe(true);
    expect(f['1,2,0']).toEqual(bed(1, '2026-12-07'));
    expect(growFlowers(f, '2026-12-07')).toBe(false);
    expect(f['1,2,0'].steps).toBe(1);
  });

  it('the clock put forward by days gives one step, not one a day', () => {
    const f = { '0,0,0': bed(0, '2026-12-06') };
    growFlowers(f, '2027-03-01');
    expect(f['0,0,0']).toEqual(bed(1, '2027-03-01'));
  });

  it('the clock put back takes nothing and gives nothing; the bed grows again on the first day after its own', () => {
    const f = { '0,0,0': bed(1, '2026-12-08') };
    expect(growFlowers(f, '2026-12-01')).toBe(false);
    expect(f['0,0,0']).toEqual(bed(1, '2026-12-08'));
    expect(growFlowers(f, '2026-12-08')).toBe(false);
    expect(growFlowers(f, '2026-12-09')).toBe(true);
    expect(f['0,0,0'].steps).toBe(2);
  });

  it('a bed at its last step stays there: nothing withers', () => {
    const f = { '0,0,0': bed(FLOWER_STEPS, '2026-12-06') };
    for (const d of ['2026-12-07', '2026-12-20', '2027-01-05']) growFlowers(f, d);
    expect(f['0,0,0'].steps).toBe(FLOWER_STEPS);
  });

  it('the walkthrough\'s next day: a step on each bed, the last one kept', () => {
    const f = { a: bed(0, '2026-12-06'), b: bed(FLOWER_STEPS, '2026-12-06') };
    nextFlowerDay(f, '2026-12-06');
    expect(f.a.steps).toBe(1);
    expect(f.b.steps).toBe(FLOWER_STEPS);
  });

  it('a bed put is noted as put today, one taken away forgotten, the others kept as they are', () => {
    const f = { '1,1,0': bed(2, '2026-12-01'), '2,2,0': bed(1, '2026-12-03') };
    expect(syncFlowers(f, [{ x: 1, z: 1, f: 0 }, { x: 3, z: 4, f: 1 }], '2026-12-06')).toBe(true);
    expect(f).toEqual({ '1,1,0': bed(2, '2026-12-01'), '3,4,1': bed(0, '2026-12-06') });
    expect(syncFlowers(f, [{ x: 1, z: 1, f: 0 }, { x: 3, z: 4, f: 1 }], '2026-12-07')).toBe(false);
  });

  it('a damaged field reads as no beds, a damaged entry is dropped or mended, and the field is written back sound', () => {
    for (const raw of [undefined, null, 'x', 5, [], { '1,1,0': 'x' }]) {
      const ws: Record<string, unknown> = { flowers: raw };
      expect(readFlowers(ws)).toEqual({});
      expect(ws.flowers).toEqual({});
    }
    const ws: Record<string, unknown> = { flowers: { '1,1,0': { steps: 9, day: '2026-12-06' }, '2,2,0': { steps: 'a', day: '2026-12-06' }, '3,3,0': { steps: 1, day: 'yesterday' }, 'x,y': { steps: 1, day: '2026-12-06' }, '4,4,1': { steps: -2, day: '2026-12-05' } } };
    expect(readFlowers(ws)).toEqual({ '1,1,0': bed(FLOWER_STEPS, '2026-12-06'), '2,2,0': bed(0, '2026-12-06'), '4,4,1': bed(0, '2026-12-05') });
  });
});
