import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import type { WorldState } from '../../core/save';
import { occluders } from './hiding';
import { CASTLE, EASEL, GLADE_WICKET, POND, SHOP_SIGN, SPAWN, TREE_WAY, UNICORN } from './layout';
import { placeTrees, type TreeSpot } from './scenery';
import {
  AFTER_FINALE, ARC, BUTTON_R, FLIGHT_S, FLOWER, FOLLOW, HEAD_H, MARK, RING_OFF, RING_R, STEER, arcAt, caught, follow, landed, moodOf, placeOf, rings, takeOff,
} from './star-flower';
import { height, nearestOnPath } from './terrain';
import { OAKS } from './collect';
import { SHRINE } from './quests';
import { tuning } from '../../core/tuning';

const today = '2026-12-15', tomorrow = '2026-12-16';
const ws = (): WorldState => ({ flags: {}, shards: [] } as unknown as WorldState);
const treesOf = (density: number): TreeSpot[] => {
  const { placed, grove, drawing } = placeTrees(mulberry32(2024), density);
  return [...placed, ...drawing, ...grove];
};
/** The whole corridor of the flight: the centre line and both edges, from the start to the landing, with the margin. */
const samples = (): { u: number; o: number; x: number; y: number; z: number }[] => {
  const out: { u: number; o: number; x: number; y: number; z: number }[] = [];
  for (let i = 0; i <= 400; i++) for (const o of [-STEER, 0, STEER]) { const u = i / 400, p = placeOf(u, o); out.push({ u, o, x: p.x, y: p.y, z: p.z }); }
  return out;
};

describe('after the finale (../../game/final-party.ts)', () => {
  // (clear of every obstacle of the world: the walkthrough's block `finale`, `__game.free`)
  it('she stands clear of the gazebo, and neither it, a trunk nor the easel is between the camera behind her and the flower', () => {
    const p = AFTER_FINALE, d = Math.hypot(p.x - FLOWER.x, p.z - FLOWER.z), back = tuning.camDist / d;
    const cam = { x: p.x + (p.x - FLOWER.x) * back, z: p.z + (p.z - FLOWER.z) * back };
    const off = (q: { x: number; z: number }) => {
      const dx = FLOWER.x - cam.x, dz = FLOWER.z - cam.z, t = Math.max(0, Math.min(1, ((q.x - cam.x) * dx + (q.z - cam.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(q.x - cam.x - dx * t, q.z - cam.z - dz * t);
    };
    expect(off(SHRINE)).toBeGreaterThan(4);
    expect(off(EASEL)).toBeGreaterThan(2);
    for (const t of [...treesOf(1), ...treesOf(0.6), ...OAKS]) expect(off(t), `the tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`).toBeGreaterThan(1.5);
    expect(Math.hypot(p.x - POND.x, p.z - POND.z), 'not in the pond').toBeGreaterThan(POND.r + 2);
  });
});

describe('the rings of the star flower', () => {
  it('nine of them, each within the reach of the steering; without steering she catches three or four, steering - every one', () => {
    expect(RING_OFF.length).toBe(9);
    for (const r of RING_OFF) expect(Math.abs(r) + RING_R * 0.4).toBeLessThanOrEqual(STEER);
    const straight = RING_OFF.filter((r) => caught(0, r)).length;
    expect(straight).toBeGreaterThanOrEqual(3);
    expect(straight).toBeLessThanOrEqual(4);
    expect(RING_OFF.every((r) => caught(r, r))).toBe(true);
    // the follow of the stick gets from the middle to a ring's side in the time between two rings
    const gap = FLIGHT_S * 0.095;
    for (let i = 1; i < RING_OFF.length; i++) {
      let o = RING_OFF[i - 1];
      for (let t = 0; t < gap; t += 1 / 60) o = follow(o, RING_OFF[i] / STEER, 1 / 60);
      expect(caught(o, RING_OFF[i]), `ring ${i + 1}`).toBe(true);
    }
  });
  it('a ring is never at the same place twice, and they come in order along the arc', () => {
    const us = rings().map((r) => r.u);
    expect([...us].sort((p, q) => p - q)).toEqual(us);
    expect(us[0]).toBeGreaterThan(0.05);
    expect(us[us.length - 1]).toBeLessThan(0.95);
  });
  it('the stick answers at once: within 0.2 s she has gone nine tenths of the way', () => {
    let o = 0;
    for (let t = 0; t < 0.2; t += 1 / 60) o = follow(o, 1, 1 / 60);
    expect(o).toBeGreaterThan(0.9 * STEER);
    expect(FOLLOW).toBeGreaterThanOrEqual(12);
    expect(follow(0, 5, 10)).toBeLessThanOrEqual(STEER + 1e-9);   // never past the corridor
  });
});

describe('the arc of the star flower', () => {
  it('takes off from the flower\'s head and lands by it', () => {
    const a = arcAt(0), z = arcAt(1);
    expect(Math.hypot(a.x - FLOWER.x, a.z - FLOWER.z)).toBeLessThan(0.1);
    expect(a.y - height(FLOWER.x, FLOWER.z)).toBeCloseTo(HEAD_H, 0);
    expect(Math.hypot(z.x - FLOWER.x, z.z - FLOWER.z)).toBeLessThan(4);
    expect(z.y - height(z.x, z.z)).toBeLessThan(0.8);
  });
  it('keeps over the ground over its whole width, and its speed is that of a flight, not a rush', () => {
    for (const s of samples()) if (s.u > 0.1 && s.u < 0.9) expect(s.y - height(s.x, s.z), `u ${s.u} o ${s.o}`).toBeGreaterThan(1.1);
    let len = 0, prev = arcAt(0);
    for (let i = 1; i <= 400; i++) { const p = arcAt(i / 400); len += Math.hypot(p.x - prev.x, p.z - prev.z); prev = p; }
    expect(len / FLIGHT_S).toBeGreaterThan(3);
    expect(len / FLIGHT_S).toBeLessThan(8);
  });
  for (const [what, density] of [['the phone', 0.75], ['the computer', 1]] as const) {
    it(`no tree stands in the corridor (${what}), no house, rock or the castle, and the camera behind her is clear too`, () => {
      const trees = treesOf(density), occ = occluders();
      const bad: string[] = [];
      for (const s of samples()) {
        for (const t of trees) {
          const g = height(t.x, t.z), reach = Math.max(1.2, 0.35 * t.h) + 0.6;
          if (Math.hypot(s.x - t.x, s.z - t.z) < reach && s.y > g - 0.5 && s.y < g + t.h + 0.6) bad.push(`u ${s.u.toFixed(2)} o ${s.o}: tree ${t.h.toFixed(1)} m at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
        }
        for (const o of occ) if (Math.hypot(s.x - o.x, s.z - o.z) < o.r + 1.5 && s.y < height(o.x, o.z) + o.top + 1) bad.push(`u ${s.u.toFixed(2)}: occluder at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
      }
      // the game saves her place as it stands (a ring is a star, a star is a save): the ground under the centre line is no water
      for (const s of samples().filter((q) => q.o === 0)) if (Math.hypot(s.x - POND.x, s.z - POND.z) < POND.r + 1) bad.push(`u ${s.u.toFixed(2)} o ${s.o}: over the pond`);
      // the camera: 8 m behind her, 2.4 m up, on the centre line, held on the line two seconds back
      for (let i = 0; i <= 400; i++) {
        const u = i / 400, p = arcAt(u);
        const cx = p.x - Math.sin(p.heading) * 8, cz = p.z - Math.cos(p.heading) * 8, cy = p.y + 2.4;
        for (const t of trees) if (Math.hypot(cx - t.x, cz - t.z) < 0.35 * t.h && cy > height(t.x, t.z) + 0.3 * t.h && cy < height(t.x, t.z) + t.h) bad.push(`camera u ${u.toFixed(2)}: crown of ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
        if (cy < height(cx, cz) + 0.8) bad.push(`camera u ${u.toFixed(2)} under the ground`);
      }
      expect([...new Set(bad)].slice(0, 12)).toEqual([]);
    });
  }
});

describe('the place of the star flower', () => {
  it('is seen from the first steps, off the path and the signboard, clear of the trees, the pond and the other places', () => {
    const p = nearestOnPath(FLOWER.x, FLOWER.z);
    expect(Math.hypot(p.x - FLOWER.x, p.z - FLOWER.z)).toBeGreaterThan(BUTTON_R + 1);          // the button does not show on the path
    expect(Math.hypot(FLOWER.x - SHOP_SIGN.x, FLOWER.z - SHOP_SIGN.z)).toBeGreaterThan(BUTTON_R + 1.5);   // the sign's button and its own never overlap
    expect(Math.hypot(FLOWER.x - POND.x, FLOWER.z - POND.z)).toBeGreaterThan(POND.r + 6);
    for (const q of [UNICORN, EASEL, GLADE_WICKET, TREE_WAY, CASTLE]) expect(Math.hypot(FLOWER.x - q.x, FLOWER.z - q.z)).toBeGreaterThan(BUTTON_R + 3);
    // from the spawn she looks to -z: the flower is within 40 degrees of that line seen from the camera (6 m behind her)
    const camZ = SPAWN.z + 6, ang = Math.atan2(Math.abs(FLOWER.x - SPAWN.x), camZ - FLOWER.z);
    expect(ang).toBeLessThan((40 * Math.PI) / 180);
    for (const density of [0.75, 1]) for (const t of treesOf(density)) expect(Math.hypot(FLOWER.x - t.x, FLOWER.z - t.z), `tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`).toBeGreaterThan(3.5);
  });
  it('the arc is on the list: its first point is the flower', () => { expect(ARC[0][0]).toBe(FLOWER.x); expect(ARC[0][1]).toBe(FLOWER.z); });
});

describe('the day of the star flower: the first flight free, then five stars; nothing lost without a flight', () => {
  it('the first flight of a day, then flights again, and the first once more the next day', () => {
    const w = ws();
    expect(takeOff(w, today)).toBe('first');
    landed(w, today);
    expect(takeOff(w, today)).toBe('again');
    landed(w, today);
    expect(moodOf(w, today)).toBe('again');
    expect(moodOf(w, tomorrow)).toBe('first');
  });
  it('a flight cut off (a reload, a closed tab): the first is the first again, a later one a flight again', () => {
    const w = ws();
    takeOff(w, today);                              // in the air - then the page is gone
    expect(moodOf(w, today)).toBe('first');
    landed(w, today);
    takeOff(w, today);
    expect(moodOf(w, today)).toBe('again');
    expect(moodOf(w, tomorrow)).toBe('first');
  });
  it('the marks of the time a flight again was paid for: a paid one cut off pays a star a ring, on any day', () => {
    const w = ws();
    w.marks = { [MARK]: { v: 'air:paid', day: today } } as WorldState['marks'];
    expect(takeOff(w, tomorrow)).toBe('prepaid');
    expect(moodOf(w, tomorrow)).toBe('prepaid');    // cut off once more: still hers
    w.marks = { [MARK]: { v: 'flown', day: today } } as WorldState['marks'];
    expect(moodOf(w, today)).toBe('again');
  });
  it('the mark is damaged or unknown: a free flight', () => {
    const w = ws();
    w.marks = { [MARK]: { v: '', day: today } } as WorldState['marks'];
    expect(moodOf(w, today)).toBe('first');
  });
});
