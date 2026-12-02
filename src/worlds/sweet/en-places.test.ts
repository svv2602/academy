/**
 * Pip in the Sweet Land and the places of his command (./en-places.ts, WORLD-27, LEARN-23): by the rule of the task,
 * each big cake 15-25 m from him, clear of the residents and the things of the land; on the ground she can walk to, off
 * the ways, the river, the stars and the finds; he himself beside the arch, out of its passage and of the ways.
 */
import { describe, expect, it } from 'vitest';
import { EN_GO_FAR, EN_GO_NEAR, enPlacesProblems, inRing, kindsAt } from '../../game/worldtasks/en-go';
import { COLLECT, DAILY_PLACES } from './collect';
import { ARCH_OUT, BIG_CAKES, EN_GIVEN, EN_PLACES, PIP_PLACE, READ_PLACES, buildBigCakes } from './en-places';
import { readPlacesProblems } from '../../game/worldtasks/signpost';
import {
  BRIDGE, CAKE, CANDY_BOX, CAROUSEL, CAVE, COTTON_CLOUD, EASEL, FOUNTAIN, GUM_MACHINE, HALF, HOUSE, LANDMARKS, MILL, MILLSTONE,
  MYSTERY_SPOTS, RIVER_HALF, SCALES_AT, SPAWN, TREE_ARCH, ZONES,
} from './layout';
import { pathDist, riverDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const THINGS = [CAKE, MILL, HOUSE, BRIDGE, CAVE, SCALES_AT, CANDY_BOX, COTTON_CLOUD, GUM_MACHINE, MILLSTONE, CAROUSEL, FOUNTAIN, EASEL];
const BUSY = [...Object.values(ZONES).filter((z) => z !== ZONES.square), ...Object.values(LANDMARKS).filter((l) => l !== LANDMARKS.square), ...THINGS, SPAWN, TREE_ARCH, ARCH_OUT];

describe('Pip in the Sweet Land and the big cakes of his command', () => {
  it('are in order by the rule of the task: each 15-25 m from him, clear of the residents; three, apart', () => {
    expect(enPlacesProblems(EN_PLACES, EN_GIVEN, BUSY)).toEqual([]);
    expect(kindsAt(EN_PLACES, EN_GIVEN)).toEqual(['cake']);
    expect(inRing(EN_PLACES, 'cake', EN_GIVEN)).toHaveLength(3);
    expect(EN_PLACES.every((p) => d(p, EN_GIVEN) >= EN_GO_NEAR && d(p, EN_GIVEN) <= EN_GO_FAR)).toBe(true);
    const apart = BIG_CAKES.flatMap((a, i) => BIG_CAKES.slice(i + 1).map((b) => d(a, b)));
    expect(Math.min(...apart)).toBeGreaterThan(15);
  });

  it('each stands where she can walk to it: in the land, a few steps off a way, out of the river, clear of the things, the stars and the finds', () => {
    const bad = BIG_CAKES.flatMap((p, i) => [
      Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF - 6 && 'beyond the land',
      pathDist(p.x, p.z) < 3 && 'on a way',
      pathDist(p.x, p.z) > 10 && 'far from any way',
      riverDist(p.x, p.z) < RIVER_HALF + 5 && 'at the river',
      BUSY.some((b) => d(b, p) < 8) && 'at a resident or a thing of the land',
      [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES].some((f) => d(f, p) < 5) && 'at a star or a find',
    ].filter(Boolean).map((w) => `cake ${i} (${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
  });

  it('he stands beside the arch, out of its passage and of the ways, facing where she comes out', () => {
    expect(d(PIP_PLACE, TREE_ARCH)).toBeGreaterThan(3);
    expect(d(PIP_PLACE, TREE_ARCH)).toBeLessThan(4);
    expect(d(PIP_PLACE, ARCH_OUT)).toBeGreaterThan(5);
    expect(pathDist(PIP_PLACE.x, PIP_PLACE.z)).toBeGreaterThan(5);
    expect([PIP_PLACE.x, PIP_PLACE.z]).toEqual([48.5, 6.2]);
    expect(PIP_PLACE.heading).toBeCloseTo(Math.atan2(ARCH_OUT.x - PIP_PLACE.x, ARCH_OUT.z - PIP_PLACE.z), 6);
  });

  it('the cakes: five meshes in all (the icing of each in its colour), each of a shared material', () => {
    const g = buildBigCakes(() => 0.5);
    expect(g.children.map((c) => c.name)).toEqual(['big-cakes-sponge', 'big-cake-icing-0', 'big-cake-icing-1', 'big-cake-icing-2', 'big-cakes-cherry']);
    expect(g.children.every((m) => (m as import('three').Mesh).material && ((m as import('three').Mesh).material as { name: string }).name.startsWith('style:'))).toBe(true);
  });

  it('the places of reading are the big cakes by their icing: right by the rule, alike in name, each a cake of the command', () => {
    expect(readPlacesProblems(READ_PLACES, BUSY)).toEqual([]);
    expect(READ_PLACES.map((p) => [p.x, p.z])).toEqual(BIG_CAKES.map((p) => [p.x, p.z]));
    expect(READ_PLACES.every((p) => p.kind === 'cake' && p.to.uk.endsWith(' торта'))).toBe(true);
  });
});
