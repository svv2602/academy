import { mulberry32 } from '../../../core/util';
import { FAN_SPOT, FROM_TREE, HOMES, HOME_WICKET, TREE_WICKET, KHOVRASHOK, RINK, RINK_FAR, SCALES_AT, SPAWN, CLOCK, EASEL, type Place } from '../layout';
import { CHEST, DUNE, DUNE_FRONT, FLOE, MIRAGE_AT, MOUND, NEST, NEST_CAM } from '../secrets';
import { PLANT_AT } from '../sapling';
import { toWorld } from '../../../game/motion/course';
import { STORK_COURSE } from '../stork';
import { onPath, POOL, SEA } from './ground';

/** Where the reserve's deeds, residents and secrets are, m round each: no decoration is scattered there. */
export function reserved(withArena = true): (Place & { r: number })[] {
  const at = (p: Place, r: number) => ({ x: p.x, z: p.z, r });
  return [
    ...Object.values(HOMES).map((h) => at(h, 2.2)), at(KHOVRASHOK, 1.4), at(SCALES_AT, 3.8), at(CLOCK, 4.5), at(RINK, 6),
    at(RINK_FAR, 2.2), at(PLANT_AT, 3), at(MOUND, MOUND.r + 0.6), at(CHEST, 2), at(NEST, 1.8), at(NEST_CAM, 1.5), at(FLOE, 4),
    at(DUNE, 2), at(DUNE_FRONT, 2), at(MIRAGE_AT, 3), at(FAN_SPOT, 3), at(SPAWN, 3), at(HOME_WICKET, 2.5), at(TREE_WICKET, 2.5), at(FROM_TREE, 2), at(EASEL, 2),
    at(SEA, SEA.r + 1), at(POOL, POOL.r + 0.6),
    // the arena of the run after the stork (../stork.ts): nothing of the decoration stands in it
    ...(withArena ? [-5, 0, 5].flatMap((a) => [0, 3, 6, 9].map((d) => at(toWorld(STORK_COURSE, { a, d }), 3.5))) : []),
  ];
}

export interface Put extends Place { s: number; rot: number }

/**
 * `n` places of small decoration in the ring `minR`..`maxR` round `middle`, off the paths and off what is reserved;
 * the same every time for a seed.
 */
export function scatter(seed: number, n: number, middle: Place, maxR: number, minR = 0, margin = 0.3): Put[] {
  const rnd = mulberry32(seed), keep = reserved(), out: Put[] = [];
  for (let t = 0; out.length < n && t < n * 40; t++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(minR * minR + rnd() * (maxR * maxR - minR * minR));
    const x = middle.x + Math.cos(a) * r, z = middle.z + Math.sin(a) * r;
    if (onPath(x, z, margin) || keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + margin)) continue;
    out.push({ x, z, s: 0.75 + rnd() * 0.5, rot: rnd() * Math.PI * 2 });
  }
  return out;
}
