import { describe, expect, it } from 'vitest';
import { CAROL, CAROLERS, carolAt, carolFrom, carolLength, carolersOf, customsHour } from './carols';
import { RESIDENTS } from './final';
import { PORTALS } from './layout';
import { firAt, FIR } from './winter-look';
import { BOARD } from './board-look';
import { CAULDRON } from './cauldron-look';
import { GARDEN_BEDS } from '../../game/garden';
import { bedAt } from './garden-look';
import { placeGlade } from './glade-look';
import { STUMP, stumpAt } from './tree-look';

describe('the carollers of the hub (WORLD-31 step 2)', () => {
  it('every caroller is a resident of the final chapter, the fox with the star first', () => {
    for (const c of CAROLERS) expect(RESIDENTS.some((r) => r.world === c.world && r.id === c.id), `${c.world}/${c.id}`).toBe(true);
    expect(CAROLERS[0]).toEqual({ world: 'fairy', id: 'fox' });
  });
  it('walk only for the worlds done', () => {
    expect(carolersOf({ worlds: {} } as never)).toEqual([]);
    const two = carolersOf({ worlds: { fairy: { final: true }, sea: { final: false } } } as never);
    expect(two.map((r) => r.id)).toEqual(['fox', 'deer']);
  });
  it('come in the evening and the night, not in the day', () => {
    expect([16.5, 18, 23, 0, 5.9].every(customsHour)).toBe(true);
    expect([6, 9, 12, 16.4].some(customsHour)).toBe(false);
  });
  it('the walk starts and ends at arches, keeps clear of the fir and goes on without jumps', () => {
    for (let from = 0; from < PORTALS.length; from++) {
      const len = carolLength(), a = carolAt(0, from), b = carolAt(len, from), to = (from + CAROL.arches) % PORTALS.length;
      expect(Math.hypot(a.x - PORTALS[from].x, a.z - PORTALS[from].z)).toBeLessThan(0.05);
      expect(Math.hypot(b.x - PORTALS[to].x, b.z - PORTALS[to].z)).toBeLessThan(0.05);
      const fir = firAt();
      let was = a;
      for (let d = 0.25; d <= len; d += 0.25) {
        const p = carolAt(d, from);
        expect(Math.hypot(p.x - was.x, p.z - was.z)).toBeLessThan(0.3);
        expect(Math.hypot(p.x - fir.x, p.z - fir.z)).toBeGreaterThan(FIR.r + 0.5);
        was = p;
      }
    }
  });
  it('come out of the arch ahead of the camera', () => {
    const p = PORTALS[3];
    expect(carolFrom({ x: 0, z: 0 }, p.x, p.z)).toBe(3);
  });
  it('walks clear of the cauldron, the board, the stump, the beds and the glade\'s colliders', () => {
    const near: { x: number; z: number; r: number; what: string }[] = [
      { ...CAULDRON, r: 1.4, what: 'cauldron' }, { ...BOARD, r: 1.4, what: 'board' }, { ...stumpAt(), r: STUMP.ring + 0.5, what: 'stump' },
      ...GARDEN_BEDS.map((_, i) => ({ ...bedAt(i), r: 1.2, what: `bed ${i}` })),
      ...placeGlade(PORTALS).colliders.map((c, i) => ({ x: c.x, z: c.z, r: c.r + 0.3, what: `collider ${i}` })),
    ];
    const hits = new Set<string>();
    for (let from = 0; from < PORTALS.length; from++) for (let d = 0; d <= carolLength(); d += 0.25) {
      const p = carolAt(d, from);
      for (const o of near) if (Math.hypot(p.x - o.x, p.z - o.z) < o.r) hits.add(`${from}: ${o.what}`);
    }
    expect([...hits]).toEqual([]);
  });
});
