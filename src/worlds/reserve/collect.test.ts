// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { COLLECT_KINDS, collectProblems, isHigh } from '../../game/collections';
import { easelStand } from '../../game/easel-place';
import { COLLECT, DAILY_PLACES, STEP_UP, SUPPORTS, support } from './collect';
import { colliders, ground } from './index';
import { EASEL, HOMES, HOUSE, LANDS, landOf, type LandId } from './layout';
import { Batch } from './look/batch';
import { onPath, toPath } from './look/ground';
import { desert, forest, shore, type Block } from './look/lands';
import { reserved } from './look/places';
import { yard } from './look/yard';
import { forestTrees } from './scenery';
import { trailOf } from './tracks';

// the world's module draws the glow of the sparks on a canvas as it loads (src/game/fx.ts): not needed here
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

type P = { x: number; z: number };
const near = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
/** The finds on the ground and on a support: the drops up high are apart. */
const sets = COLLECT.items.filter((i) => !isHigh(i.kind));
const PARTS = Object.keys(LANDS) as LandId[];
/** m from the nearest way; from the yard's middle paths lead to every land. */
const way = (p: P) => Math.min(...PARTS.filter((l) => l !== 'yard').map((l) => toPath(p.x, p.z, l as Exclude<LandId, 'yard'>)));

/** The round obstacles of the scenery as ./scenery.ts lays them, and what stands tall at the landmarks. */
function solid(): { x: number; z: number; r: number }[] {
  const out: { x: number; z: number; r: number }[] = [];
  const block: Block = (x, z, r) => out.push({ x, z, r });
  forest(new Batch(), block); shore(new Batch(), block); desert(new Batch(), block); yard(new Batch(), block);
  for (const t of forestTrees()) block(t.x, t.z, 1.7);
  for (let i = -1; i <= 1; i++) block(HOUSE.x + i * 2, HOUSE.z, 2.4);
  block(LANDS.forest.x - 2, LANDS.forest.z - 3, 2.5); block(LANDS.steppe.x - 2, LANDS.steppe.z - 8, 4);
  block(LANDS.shore.x - 3, LANDS.shore.z - 9, 3.4); block(LANDS.desert.x - 4, LANDS.desert.z + 8, 1);
  block(LANDS.polar.x - 7, LANDS.polar.z - 5, 3);
  return out;
}

describe('the collections of the reserve (PLAY-25, the customer\'s word of 2026-12-14)', () => {
  it('pebbles and eggshells, six of each, one of each in every part; three drops up high', () => {
    expect(collectProblems(COLLECT)).toEqual([]);
    for (const kind of ['pebble', 'eggshell'] as const) {
      expect(COLLECT_KINDS[kind].world).toBe('reserve');
      expect(COLLECT.items.filter((i) => i.kind === kind).map((i) => landOf(i.x, i.z, 0)).sort(), kind).toEqual([...PARTS].sort());
    }
    expect(COLLECT.items.filter((i) => isHigh(i.kind))).toHaveLength(3);
    expect(DAILY_PLACES.map((p) => landOf(p.x, p.z, 0)).sort()).toEqual([...PARTS].sort());
  });

  it('the picture (PLAY-29): six pieces of a 3 x 2 frame, one in every part; the easel in the yard, off the ways and clear', () => {
    expect(COLLECT.items.filter((i) => i.kind === 'piece').map((i) => landOf(i.x, i.z, 0)).sort()).toEqual([...PARTS].sort());
    expect(COLLECT.picture).toMatchObject({ cols: 3, rows: 2 });
    expect(existsSync(`worlds-data/reserve/${COLLECT.picture!.image}.webp`)).toBe(true);
    const walls = solid(), busy = reserved().filter((k) => k.x !== EASEL.x || k.z !== EASEL.z);
    for (const p of [EASEL, easelStand(EASEL)]) {
      expect(landOf(p.x, p.z, 0)).toBe('yard');
      expect(onPath(p.x, p.z, 0.8)).toBe(false);
      for (const k of [...walls, ...busy]) expect(near(k, p), `(${k.x}, ${k.z})`).toBeGreaterThanOrEqual(k.r + 0.5);
      for (const f of [...sets, ...DAILY_PLACES]) expect(near(f, p)).toBeGreaterThanOrEqual(2.5);
    }
  });

  it('seen from a way and a few steps aside, clear of the things of the tasks, the secrets, the people and the obstacles', () => {
    const busy = reserved(), walls = solid(), trail = [1, 2, 3, 4, 5, 6].flatMap((s) => trailOf(HOMES.burmylo, s));
    // the stump is not placed for the eggshell: it is the forest's feeder, standing there since the look was built
    const places = [...sets.filter((i) => i.way !== 'hop'), ...SUPPORTS.filter((s) => s.kind !== 'stump'), ...DAILY_PLACES];
    const bad = places.flatMap((p) => [
      onPath(p.x, p.z, 0.8) && 'on a way',
      way(p) > 6 && 'not seen from a way',
      ...busy.filter((k) => near(k, p) < k.r + 0.9).map((k) => `at a thing of the world (${k.x}, ${k.z})`),
      ...walls.filter((k) => near(k, p) < k.r + 0.8).map((k) => `at an obstacle (${k.x.toFixed(1)}, ${k.z.toFixed(1)})`),
      trail.some((t) => near(t, p) < 1.5) && 'on the badger\'s trail',
    ].filter(Boolean).map((w) => `(${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
  });

  it('apart: two finds 5 m at least; the places of the find of the day 6 m from every find and 12 m apart', () => {
    sets.forEach((a, i) => sets.forEach((b, j) => { if (j > i) expect(near(a, b), `${i} ${j}`).toBeGreaterThanOrEqual(5); }));
    for (const p of DAILY_PLACES) for (const f of [...sets, ...SUPPORTS]) expect(near(p, f), `(${p.x}, ${p.z})`).toBeGreaterThanOrEqual(6);
    DAILY_PLACES.forEach((a, i) => DAILY_PLACES.forEach((b, j) => { if (j > i) expect(near(a, b)).toBeGreaterThanOrEqual(12); }));
  });

  it('a support: she walks against its side, a jump puts her up on it, and the eggshell there is taken only from up there', () => {
    for (const s of SUPPORTS) {
      expect(support(s.x, s.z, 0), s.kind).toBeNull();
      expect(support(s.x, s.z, s.top - STEP_UP)).toBe(s.top);
      expect(support(s.x + s.r + 0.1, s.z, s.top)).toBeNull();
      colliders.length = 0;
      colliders.push({ x: s.x, z: s.z, r: s.r, top: s.top - STEP_UP });
      const low = { x: s.x + s.r, y: 0, z: s.z }, up = { x: s.x + s.r / 2, y: s.top, z: s.z };
      ground.resolve(low as never, 0.4);
      expect(low.x - s.x).toBeCloseTo(s.r + 0.4);
      ground.resolve(up as never, 0.4);
      expect(up.x - s.x).toBeCloseTo(s.r / 2);
      expect(sets.some((i) => i.way === 'hop' && i.x === s.x && i.z === s.z && i.y > s.top)).toBe(true);
    }
    colliders.length = 0;
  });

  it('a drop up high is within her reach across: not inside an obstacle of the house, the oak or the berg', () => {
    // what keeps her out as she flies (./scenery.ts), with her own radius; TAKE_R is 1 m
    const walls = [...[-1, 0, 1].map((i) => ({ x: HOUSE.x + i * 2, z: HOUSE.z, r: 1.9 })),
      { x: LANDS.forest.x - 2, z: LANDS.forest.z - 3, r: 1 }, { x: LANDS.polar.x - 7, z: LANDS.polar.z - 5, r: 2.6 }];
    for (const d of COLLECT.items.filter((i) => isHigh(i.kind))) for (const w of walls) expect(near(w, d), `(${d.x}, ${d.z})`).toBeGreaterThan(w.r + 0.4 - 1);
  });
});
