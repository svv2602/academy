// @vitest-environment happy-dom
/** The finds grown again (./regrow.ts, PLAY-40): 5-6 a day a world, off today's find of the day, into the stash alone. */
import { describe, expect, it, vi } from 'vitest';
import { loadWorlds } from '../worlds';
import { COLLECT, DAILY_PLACES } from '../worlds/fairy/collect';
import { dailyPlace } from './daily-find';
import { setKindsOf } from './collections';
import { REGROW_MAX, REGROW_MIN, markRegrowTold, regrowOf, regrowTold, regrownTaken, takeRegrown } from './regrow';

vi.mock('./fx', () => ({ glowTex: null, Sparks: class {} }));

const FAIRY = { id: 'fairy', collect: COLLECT, daily: { places: DAILY_PLACES } };
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10));

describe('what grows again on a day', () => {
  it('none without places of the find of the day or without sets', () => {
    expect(regrowOf({ id: 'x', collect: COLLECT }, '2026-11-30')).toEqual([]);
    expect(regrowOf({ id: 'x', daily: { places: DAILY_PLACES } }, '2026-11-30')).toEqual([]);
  });

  it('5 or 6 of its kinds of sets, each at its own place of the find of the day, never at today\'s one', () => {
    const kinds = setKindsOf(COLLECT);
    for (const day of days(40)) {
      const list = regrowOf(FAIRY, day);
      expect(list.length).toBeGreaterThanOrEqual(REGROW_MIN);
      expect(list.length).toBeLessThanOrEqual(REGROW_MAX);
      const places = list.map((r) => DAILY_PLACES.findIndex((p) => p.x === r.x && p.z === r.z));
      expect(places).not.toContain(-1);
      expect(new Set(places).size).toBe(list.length);
      expect(places).not.toContain(dailyPlace(DAILY_PLACES.length, day));
      for (const r of list) expect(kinds).toContain(r.kind);
      expect(list.map((r) => r.n)).toEqual(list.map((_, i) => i));
      expect(regrowOf(FAIRY, day)).toEqual(list);          // the same day, the same finds
    }
  });

  it('over days both counts, every kind and every place come out; days differ', () => {
    const all = days(30).map((d) => regrowOf(FAIRY, d));
    expect(new Set(all.map((l) => l.length))).toEqual(new Set([5, 6]));
    expect(new Set(all.flat().map((r) => r.kind)).size).toBe(setKindsOf(COLLECT).length);
    expect(new Set(all.flat().map((r) => `${r.x},${r.z}`)).size).toBe(DAILY_PLACES.length);
    expect(JSON.stringify(all[0])).not.toBe(JSON.stringify(all[1]));
  });

  it('every world with places grows its own kinds (the worlds of the valley, not the hub)', async () => {
    const grow: string[] = [];
    for (const def of await loadWorlds()) {
      const list = regrowOf(def, '2026-11-30');
      if (list.length) grow.push(def.id);
      // 5 a day at least everywhere (the sky has 6 places: 5 free beside the find of the day's, no room for more)
      for (const day of days(14)) if (list.length) expect(regrowOf(def, day).length, `${def.id} ${day}`).toBeGreaterThanOrEqual(REGROW_MIN);
      const kinds = def.collect ? setKindsOf(def.collect) : [];
      for (const r of list) expect(kinds).toContain(r.kind);
    }
    expect(grow.sort()).toEqual(['fairy', 'forest', 'reserve', 'sea', 'sky', 'sweet']);
  });
});

describe('what is taken', () => {
  it('kept by the day: another day starts anew; a broken field is none', () => {
    const ws: { regrow?: { day: string; taken: number[]; told?: true } } = {};
    expect(regrownTaken(ws, '2026-11-30')).toEqual([]);
    takeRegrown(ws, '2026-11-30', 2);
    takeRegrown(ws, '2026-11-30', 2);
    takeRegrown(ws, '2026-11-30', 0);
    expect(regrownTaken(ws, '2026-11-30')).toEqual([2, 0]);
    expect(regrownTaken(ws, '2026-12-01')).toEqual([]);
    takeRegrown(ws, '2026-12-01', 1);
    expect(ws.regrow).toEqual({ day: '2026-12-01', taken: [1] });
    ws.regrow = { day: '2026-12-01', taken: 'x' as never };
    expect(regrownTaken(ws, '2026-12-01')).toEqual([]);
  });

  it('the cat tells once a day a world; telling keeps what is taken, taking keeps the telling', () => {
    const ws: { regrow?: { day: string; taken: number[]; told?: true } } = {};
    expect(regrowTold(ws, '2026-11-30')).toBe(false);
    takeRegrown(ws, '2026-11-30', 1);
    markRegrowTold(ws, '2026-11-30');
    takeRegrown(ws, '2026-11-30', 3);
    expect(ws.regrow).toEqual({ day: '2026-11-30', taken: [1, 3], told: true });
    expect(regrowTold(ws, '2026-12-01')).toBe(false);
  });
});
