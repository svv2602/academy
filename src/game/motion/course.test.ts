import { describe, expect, it } from 'vitest';
import { MAX_STEP, centres, drift, freshDrift, goalVelocity, hop, pickTarget, run, subSteps, targetOf, toArena, toWorld, type Course } from './course';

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

describe('a hop', () => {
  const h: Course = { x: 0, z: 0, yaw: 0, way: 'hop', rowD: 5, gap: 3, open: 2, startD: 2.4, boundA: 5, backD: -1, fwdD: 6, speed: 3, hold: 0, springTo: 2.4, springS: 0.6, waitD: 2.6, dwellS: 0.5, hop: { s: 0.7, h: 0.9 } };
  const run = (steps: number, steer: number, st = freshDrift(), p = { a: 0, d: h.startD }, blocked: boolean[] = []) => {
    let q = p, through = -1;
    for (let i = 0; i < steps && through < 0; i++) { const r = hop(h, q, steer, 0.05, st, blocked); q = r.to; through = r.through; }
    return { q, through, st };
  };

  it('stays on the edge while she goes along it, and the sides are kept', () => {
    const r = run(100, 1, freshDrift(), { a: 0, d: 2.4 });
    expect(r.q.d).toBeCloseTo(2.4);
    expect(r.q.a).toBeCloseTo(h.boundA);
  });

  it('hops to the target she has stayed over for the dwell, and lands on it', () => {
    // over the middle one from the start: 0.5 s to choose, 0.7 s in the air
    const r = run(60, 0);
    expect(r.through).toBe(1);
    expect(r.q).toEqual({ a: 0, d: 5 });
  });

  it('rises along the way from the edge to the row, across to the target\'s middle', () => {
    const st = freshDrift();
    const left = run(14, 0, st, { a: -2.9, d: 2.4 }).q;     // the left one (-3) is chosen after 0.5 s; a step or two into the hop
    expect(st.chosen).toBe(0);
    expect(left.d).toBeGreaterThan(2.4);
    expect(left.d).toBeLessThan(5);
  });

  it('does not choose a target that was tried', () => {
    const r = run(60, 0, freshDrift(), { a: 0, d: 2.4 }, [false, true, false]);
    expect(r.through).toBe(-1);
    expect(r.st.chosen).toBe(-1);
  });

  it('chooses nothing between two targets', () => {
    expect(run(60, 0, freshDrift(), { a: 1.5, d: 2.4 }).st.chosen).toBe(-1);
  });
});

describe('a frame of a slow phone (1.5 to 8 s) cut into steps', () => {
  const hopC: Course = { ...base, way: 'hop', rowD: 5, gap: 3, open: 2, startD: 2.4, boundA: 5, backD: -1, fwdD: 6, speed: 3, hold: 0, springTo: 2.4, waitD: 2.6, dwellS: 0.5, hop: { s: 0.7 } } as Course;
  const runC: Course = { ...base, way: 'run', rowD: 7, gap: 3.6, open: 2.4, startD: 1.4, boundA: 6.2, backD: -1.5, fwdD: 9, speed: 5.4, hold: 0.3, springTo: 3.8 };

  it('every step is at most MAX_STEP and they add up to the frame', () => {
    for (const dt of [0.016, 0.1, 0.5, 1.5, 3, 8]) {
      const s = subSteps(dt);
      expect(Math.max(...s)).toBeLessThanOrEqual(MAX_STEP + 1e-9);
      expect(s.reduce((x, y) => x + y, 0)).toBeCloseTo(dt, 9);
    }
    expect(subSteps(0)).toEqual([]);
  });

  /** The frames of `dt` s; the same game in 0.05 s frames is the reference. */
  const frames = (dt: number, n: number) => Array.from({ length: n }, () => dt);

  it('run: held forward on the lane of a gate she goes through that gate, at any frame, and never through a post', () => {
    for (const dt of [0.05, 1.5, 3, 8]) {
      for (const k of [0, 1, 2]) {
        let p = { a: centres(runC)[k], d: runC.startD }, through = -1;
        for (const f of frames(dt, 200)) for (const h of subSteps(f)) { if (through >= 0) break; const r = run(runC, p, { a: 0, d: runC.speed }, h); p = r.to; through = r.through; }
        expect(through, `dt ${dt} gate ${k}`).toBe(k);
      }
      let p = { a: (centres(runC)[0] + centres(runC)[1]) / 2, d: runC.startD }, through = -1;      // the post between two gates
      for (const f of frames(dt, 200)) for (const h of subSteps(f)) { const r = run(runC, p, { a: 0, d: runC.speed }, h); p = r.to; if (r.through >= 0) through = r.through; }
      expect(through, `dt ${dt} post`).toBe(-1);
      expect(p.d).toBeLessThanOrEqual(runC.rowD - runC.hold + 1e-9);
    }
  });

  it('drift: steering to a target and staying chooses it at any frame, carried through it', () => {
    for (const dt of [0.05, 1.5, 3, 8]) {
      let p = { a: 0, d: base.startD }, through = -1; const st = freshDrift();
      const goal = centres(base)[2];
      for (const f of frames(dt, Math.ceil(40 / dt))) for (const h of subSteps(f)) { if (through >= 0) break; const steer = Math.abs(p.a - goal) < 0.05 ? 0 : Math.sign(goal - p.a); const r = drift(base, p, steer, h, st); p = r.to; through = r.through; }
      expect(through, `dt ${dt}`).toBe(2);
    }
  });

  it('hop: staying over a target chooses it and lands on it at any frame', () => {
    for (const dt of [0.05, 1.5, 3, 8]) {
      let p = { a: 0, d: hopC.startD }, through = -1; const st = freshDrift();
      for (const f of frames(dt, Math.ceil(12 / dt))) for (const h of subSteps(f)) { if (through >= 0) break; const r = hop(hopC, p, 0, h, st); p = r.to; through = r.through; }
      expect(through, `dt ${dt}`).toBe(1);
    }
  });
});

describe('a press on a target sends her there by herself', () => {
  it('picks the nearest column, generously, and nothing for a press far out to the side', () => {
    const xs = [200, 400, 600];
    expect(pickTarget(xs, 410)).toBe(1);
    expect(pickTarget(xs, 520)).toBe(2);          // between two: the nearer
    expect(pickTarget(xs, 130)).toBe(0);          // a thumb off the outer one
    expect(pickTarget(xs, 20)).toBe(-1);
    expect(pickTarget(xs, 790)).toBe(-1);
  });

  for (const way of ['run', 'drift', 'hop'] as const) {
    for (const i of [0, 1, 2]) {
      it(`${way}: with no stick at all she gets through target ${i}`, () => {
        const c: Course = { ...base, way, hop: { s: 0.7, h: 1 }, startA: way === 'run' ? 0 : 1.2 };
        let p = { a: c.startA ?? 0, d: c.startD }; const st = freshDrift(); let through = -1;
        for (let k = 0; k < 4000 && through < 0; k++) {
          const v = goalVelocity(c, p, i, 0.05);
          const s = way === 'run' ? run(c, p, v, 0.05) : way === 'drift' ? drift(c, p, v.a / c.speed, 0.05, st) : hop(c, p, v.a / c.speed, 0.05, st);
          p = s.to; through = s.through;
        }
        expect(through).toBe(i);
      });
    }
  }

  it('she does not overshoot the middle and shake: the last step is the distance left', () => {
    const v = goalVelocity({ ...base, way: 'drift' }, { a: 0.01, d: 0 }, 1, 0.05);
    expect(Math.abs(v.a * 0.05)).toBeLessThanOrEqual(0.01 + 1e-9);
  });
});
