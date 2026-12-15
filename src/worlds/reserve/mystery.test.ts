// @vitest-environment happy-dom
/**
 * The places of the mysterious stars of the reserve (./layout.ts MYSTERY_SPOTS, PLAY-24): enough and apart, on open ground, off
 * the paths, the sea, the yard, the places of the deeds, the secrets, the finds and the landmarks, and clear of the arena of
 * the run after the stork.
 */
import { describe, expect, it, vi } from 'vitest';
import { toWorld } from '../../game/motion/course';
import { MYSTERY_COUNT, mysteryProblems } from '../../game/mystery';
import { TABLE } from './camera';
import { COLLECT, DAILY_PLACES } from './collect';
import { LANDS, MYSTERY_SHOW_R, MYSTERY_SPOTS, RADIUS, YARD_R } from './layout';
import { onPath, SEA } from './look/ground';
import { reserved } from './look/places';
import { forestTrees } from './scenery';
import { STORK_COURSE as c } from './stork';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));
const { reserve } = await import('./index');

describe('the places of the mysterious stars of the reserve', () => {
  it('are enough and apart, and the reserve names them with its showR', () => {
    expect(mysteryProblems({ spots: MYSTERY_SPOTS }, 8)).toEqual([]);
    expect(MYSTERY_SPOTS.length).toBeGreaterThan(MYSTERY_COUNT);
    expect(reserve.mystery).toMatchObject({ spots: MYSTERY_SPOTS, showR: MYSTERY_SHOW_R, play: expect.any(Function) });
  });

  it('stand on open ground: inside the reserve, off the paths, the sea, the yard and every place of its own', () => {
    const keep = reserved(false), trees = forestTrees(), finds = [...COLLECT.items, ...DAILY_PLACES];
    const landmarks = [{ x: LANDS.forest.x - 2, z: LANDS.forest.z - 3 }, { x: LANDS.desert.x - 4, z: LANDS.desert.z + 8 }, { x: LANDS.polar.x - 7, z: LANDS.polar.z - 5 }, { x: LANDS.shore.x - 3, z: LANDS.shore.z - 9 }, TABLE];
    const bad = MYSTERY_SPOTS.flatMap((p, i) => [
      Math.hypot(p.x, p.z) > RADIUS - 8 && 'near the edge',
      Math.hypot(p.x, p.z) < YARD_R + 3 && 'in the yard',
      onPath(p.x, p.z, 3) && 'on a path',
      d(p, SEA) < SEA.r + 4 && 'in the sea',
      keep.some((q) => d(p, q) < q.r + 3.5) && 'at a place of its own',
      finds.some((f) => d(p, f) < 3) && 'at a find',
      trees.some((t) => d(p, t) < 2.5) && 'in a tree',
      landmarks.some((q) => d(p, q) < 6) && 'at a landmark',
    ].filter(Boolean).map((w) => `place ${i} (${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
  });

  it('none stands in the arena of the run after the stork', () => {
    for (let a = -c.boundA - 1; a <= c.boundA + 1; a += 1) for (let dd = c.backD - 1; dd <= c.fwdD + 1; dd += 1) {
      const w = toWorld(c, { a, d: dd });
      for (const p of MYSTERY_SPOTS) expect(d(p, w)).toBeGreaterThan(4);
    }
  });
});
