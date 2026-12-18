// @vitest-environment happy-dom
/**
 * The way back to the Great Tree from the sea (./hub-way.ts): where she comes out of its arch from the hub, and
 * the world's `arrive` that puts her there.
 */
import { describe, expect, it, vi } from 'vitest';
import { COLLECT, DAILY_PLACES } from './collect';
import { DOLPHIN_KEEP, inDolphinWay } from './dolphin';
import { FACING, FROM_HUB, OUT, arriveFrom } from './hub-way';
import { EASEL, HALF, MYSTERY_ROCKS, MYSTERY_SPOTS, SPAWN, SQUARE_ARCH, TREE_ARCH } from './layout';
import { pathDist } from './terrain';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

describe('the arch of the Great Tree in the sea', () => {
  it('she comes out of it OUT m in front of the arch, by the spawn and facing it; the arch inside the map, off the ways', () => {
    expect(Math.hypot(FROM_HUB.x - TREE_ARCH.x, FROM_HUB.z - TREE_ARCH.z)).toBeCloseTo(OUT);
    expect(FROM_HUB.facing).toBe(FACING);
    const toSpawn = Math.atan2(SPAWN.x - FROM_HUB.x, SPAWN.z - FROM_HUB.z);
    expect(Math.cos(toSpawn - FACING)).toBeGreaterThan(0.99);
    expect(Math.hypot(FROM_HUB.x - SPAWN.x, FROM_HUB.z - SPAWN.z)).toBeLessThan(6);
    expect(Math.hypot(TREE_ARCH.x - SPAWN.x, TREE_ARCH.z - SPAWN.z)).toBeLessThan(13);
    expect(Math.hypot(TREE_ARCH.x, TREE_ARCH.z)).toBeLessThan(HALF - 4);
    expect(pathDist(TREE_ARCH.x, TREE_ARCH.z)).toBeGreaterThan(4);
    expect(pathDist(FROM_HUB.x, FROM_HUB.z)).toBeGreaterThan(1);
  });

  it('the arch is off the dolphin\'s way and the residents, the finds and the stars; she comes out clear of the residents', async () => {
    const { FRIENDS } = await import('./index');
    const { BIG_SHELLS, PIP_PLACE } = await import('./en-places');
    expect(Math.hypot(PIP_PLACE.x - TREE_ARCH.x, PIP_PLACE.z - TREE_ARCH.z)).toBeGreaterThan(7);
    expect(Math.hypot(PIP_PLACE.x - FROM_HUB.x, PIP_PLACE.z - FROM_HUB.z)).toBeGreaterThan(4);
    for (const b of BIG_SHELLS) expect(Math.hypot(b.x - TREE_ARCH.x, b.z - TREE_ARCH.z)).toBeGreaterThan(8);
    expect(inDolphinWay(TREE_ARCH.x, TREE_ARCH.z, DOLPHIN_KEEP + 3)).toBe(false);
    for (const f of FRIENDS) {
      expect(Math.hypot(f.x - TREE_ARCH.x, f.z - TREE_ARCH.z)).toBeGreaterThan(7);
      expect(Math.hypot(f.x - FROM_HUB.x, f.z - FROM_HUB.z)).toBeGreaterThan(4);
    }
    for (const p of [...COLLECT.items, ...DAILY_PLACES]) expect(Math.hypot(p.x - TREE_ARCH.x, p.z - TREE_ARCH.z)).toBeGreaterThan(6);
    for (const p of [...MYSTERY_SPOTS, ...MYSTERY_ROCKS, EASEL, SQUARE_ARCH]) expect(Math.hypot(p.x - TREE_ARCH.x, p.z - TREE_ARCH.z)).toBeGreaterThan(5);
  });

  it('the world puts her there coming from the hub, at its spawn from anywhere else', () => {
    expect(arriveFrom('hub')).toEqual(FROM_HUB);
    expect(arriveFrom('fairy')).toBeNull();
    expect(arriveFrom('sweet')).toBeNull();
  });
});
