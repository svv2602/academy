import * as THREE from 'three';
import { fbm, mulberry32 } from '../../core/util';
import type { Game } from '../../game/context';
import { createCreatures as createShared, treeTops, type CreatureModels, type Creatures } from '../../game/meadow/creatures';
import { PATCH, POND } from './layout';
import { WATER_Y, height, pathDist } from './terrain';

/**
 * The creatures of the first world (PLAY-11, PLAY-12) live in its meadow: their behaviour and drawing are shared with
 * «Моя галявина» (../../game/meadow/creatures.ts, WORLD-29); here is the first world's habitat - its flower drifts, the near
 * trees' tops, its pond.
 */
export * from '../../game/meadow/creatures';

/**
 * Flower spots for the fairies: open meadow in the flower drifts (the same noise ./scenery.ts sows its drifts by),
 * off the path, the pond and the task's flower bed - the fairies must not mix with the butterflies to be counted.
 */
export function flowerSpots(n = 10, seed = 3): THREE.Vector3[] {
  const rnd = mulberry32(seed), out: THREE.Vector3[] = [];
  for (let t = 0; out.length < n && t < 4000; t++) {
    const a = rnd() * Math.PI * 2, r = 9 + rnd() * 26;
    const x = Math.cos(a) * r, z = Math.sin(a) * r - 6;
    if (fbm(x * 0.09 + 5, z * 0.09 + 77, 2) <= 0.56) continue;
    if (pathDist(x, z) < 2.5 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 || Math.hypot(x - PATCH.x, z - PATCH.z) < 8) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 2)) continue;
    // The first one near the meadow she starts in, the rest close to it: the fairies flit about one drift.
    if (Math.hypot(x - (out[0]?.x ?? 0), z - (out[0]?.z ?? 4)) > (out.length ? 12 : 14)) continue;
    out.push(new THREE.Vector3(x, height(x, z), z));
  }
  return out;
}

/** The first world's creatures in its own habitat. */
export function createCreatures(g: Game, models: CreatureModels): Creatures {
  return createShared(g, models, {
    ground: height, flowers: flowerSpots(), perches: treeTops(g.scene, { x: 2, z: -6 }),
    pond: { x: POND.x, z: POND.z, r: POND.r - 4, water: WATER_Y },
  });
}
