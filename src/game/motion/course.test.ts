import { describe, expect, it } from 'vitest';
import { centres, drift, freshDrift, run, targetOf, toArena, toWorld, type Course } from './course';

const base: Course = { x: 10, z: -4, yaw: 0, way: 'drift', rowD: 12, gap: 3.4, open: 2.4, startD: 0, boundA: 6, backD: -1, fwdD: 14, speed: 3, hold: 0.3, springTo: 7, springS: 0.6, flow: 2.4, waitD: 2.4, dwellS: 0.8 };

describe('the course of a game of motion', () => {
  it('maps the arena to the world and back at any yaw', () => {
    for (const yaw of [0, 0.7, Math.PI / 2, 3]) {
      const c = { ...base, yaw };
      for (const s of [{ a: 0, d: 0 }, { a: 2, d: 5 }, { a: -3, d: 9 }]) {
        const w = toWorld(c, s), back = toArena(c, w.x, w.z);
        expect(back.a).toBeCloseTo(s.a, 6); expect(back.d).toBeCloseTo(s.d, 6);
      }
    }
    expect(toWorld(base, { a: 1, d: 2 })).toEqual({ x: 11, z: -2 });
  });

  it('a drift is carried to the waiting line and waits there, slowing on the way', () => {
    let p = { a: 0, d: 0 }; const st = freshDrift(); const ds: number[] = [];
    for (let i = 0; i < 600 && st.chosen < 0; i++) { p = drift(base, p, 0, 0.05, st).to; ds.push(p.d); }
    expect(p.d).toBeCloseTo(base.rowD - (base.waitD ?? 0), 5);
    const early = ds[1] - ds[0], late = ds[ds.length - 1] - ds[ds.length - 2];
    expect(late).toBeLessThanOrEqual(early);
    expect(st.chosen).toBe(1);        // in the middle opening she stayed: that is the choice
  });

  it('staying in an opening for the dwell time chooses it and carries her through; missing all openings chooses nothing', () => {
    const gap = (centres(base)[2] + centres(base)[1]) / 2;     // between two openings
    let p = { a: gap, d: base.rowD - (base.waitD ?? 0) }; const st = freshDrift();
    for (let i = 0; i < 200; i++) p = drift(base, p, 0, 0.05, st).to;
    expect(targetOf(base, gap)).toBe(-1);
    expect(st.chosen).toBe(-1);
    p = { a: centres(base)[2], d: base.rowD - (base.waitD ?? 0) };
    let through = -1;
    for (let i = 0; i < 400 && through < 0; i++) { const s = drift(base, p, 0, 0.05, st); p = s.to; through = s.through; }
    expect(through).toBe(2);
  });

  it('steering is kept inside the bounds and the run still holds her off the row except in an opening', () => {
    let p = { a: 0, d: 5 }; const st = freshDrift();
    for (let i = 0; i < 400; i++) p = drift(base, p, 1, 0.05, st).to;
    expect(p.a).toBeLessThanOrEqual(base.boundA);
    const r = run({ ...base, way: 'run' }, { a: gapOf(), d: base.rowD - 0.4 }, { a: 0, d: 5 }, 0.2);
    expect(r.through).toBe(-1);
    expect(r.to.d).toBeLessThanOrEqual(base.rowD - base.hold + 1e-9);
  });
});
const gapOf = () => (centres(base)[1] + centres(base)[2]) / 2;
