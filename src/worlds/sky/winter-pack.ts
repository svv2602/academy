/**
 * The things of the winter of the Sky Islands (WORLD-31, docs/worlds/seasons.md «Облик по местам»: the snow caps of the
 * islands): drifts of snow at the feet of the trees, away from each island's middle, and a sled by the tree of the
 * castle island nearest to where she comes in. One geometry of vertex colours under one material: one draw call, built
 * once on the entry into the winter - in place of the islands' flowers and grass, which the winter hides (./winter-look.ts):
 * the sky has no call to spare (docs/worlds/seasons.md «Бюджет»). Its colours are its own: no snow of the shader on it.
 * The trees stand away from the bridges, the tasks and the lines of sight (./scenery.ts `placeTrees`): what lies at their
 * feet is out of the way as they are. Once Chirika's «Годівничка» is done (./winter-request.ts), her two feeders full of
 * grains stand by her mailbox (`feeders`).
 */
import * as THREE from 'three';
import { buildSeasonPack, placeAt as m4, seasonPart as part } from '../../game/season-things';
import { ISLANDS, RAIL, SPAWN, type Place } from './layout';
import { placeTrees } from './scenery';
import { feederGeometry, grainGeometry, FEEDER } from './winter-request';

/** A geometry with its own colours (its `color` attribute) placed by `at`, for the pack: no uv, as `seasonPart`'s. */
function own(geo: THREE.BufferGeometry, at: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(at);
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  if (g !== geo) geo.dispose();
  return g;
}

const SNOW = '#cdd3ee', WOOD = '#b0703c', RUNNER = '#3d6fd6';

/** m: a drift lies this far from its tree's middle, on the side away from the island's middle (outside its trunk). */
export const DRIFT_OFF = 1.3;

/** The island a point is on (the nearest middle). */
const islandOf = (p: Place) => Object.values(ISLANDS).reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));

/** The drifts: x, z, radius, height - one at the foot of each tree, on its outer side. */
export function skyDrifts(trees: readonly (Place & { s: number })[] = placeTrees().trees): [number, number, number, number][] {
  return trees.map((t, k) => {
    const i = islandOf(t), d = Math.hypot(t.x - i.x, t.z - i.z) || 1, ux = (t.x - i.x) / d, uz = (t.z - i.z) / d;
    const r = 0.9 + (k % 3) * 0.2;
    // inside the rail of clouds on the edge: a tree by the edge has its drift by its trunk
    const at = Math.min(d + DRIFT_OFF * t.s, i.r - RAIL - r * 0.6);
    return [i.x + ux * Math.max(at, d), i.z + uz * Math.max(at, d), r, 0.25 + (k % 2) * 0.1];
  });
}

/** m: the sled's tree is at least this far from where she comes in. */
export const SLED_AWAY = 8;

/** The sled: by the tree of the castle island nearest to the way in (SLED_AWAY from it at least), beside its drift, along the island's edge. */
export function skySled(trees: readonly (Place & { s: number })[] = placeTrees().trees): { x: number; z: number; facing: number } {
  const c = ISLANDS.castle;
  // not where she comes in: she stood on it by the nearest tree
  const own = trees.filter((t) => Math.hypot(t.x - c.x, t.z - c.z) < c.r && Math.hypot(t.x - SPAWN.x, t.z - SPAWN.z) >= SLED_AWAY);
  const t = own.reduce((a, b) => (Math.hypot(b.x - SPAWN.x, b.z - SPAWN.z) < Math.hypot(a.x - SPAWN.x, a.z - SPAWN.z) ? b : a));
  const d = Math.hypot(t.x - c.x, t.z - c.z) || 1, ux = (t.x - c.x) / d, uz = (t.z - c.z) / d;
  // beside the tree, round the island from its drift
  return { x: t.x - uz * 1.4 * t.s, z: t.z + ux * 1.4 * t.s, facing: Math.atan2(-uz, ux) };
}

/** m: the feeders stand this far to each side of Chirika's mailbox and this far behind it (away from where she is talked to). */
export const FEEDERS_SIDE = 1.2, FEEDERS_BACK = 0.5;

/** The two feeders of the request done: beside the mailbox of a resident at x, z who looks `heading`, facing as she does. */
export function skyFeeders(x: number, z: number, heading: number): { x: number; z: number; facing: number }[] {
  const fx = Math.sin(heading), fz = Math.cos(heading), sx = Math.cos(heading), sz = -Math.sin(heading);
  return [-1, 1].map((s) => ({ x: x + sx * s * FEEDERS_SIDE - fx * FEEDERS_BACK, z: z + sz * s * FEEDERS_SIDE - fz * FEEDERS_BACK, facing: heading }));
}

/** The grains in a feeder that is done: a heap of them over its tray, as many as the show's container holds. */
const GRAINS = 9;

export interface SkyWinterPackOptions {
  groundY(x: number, z: number): number;
  /** Chirika's place and heading, when her «Годівничка» is done (its sticker in the save): her feeders stand by her. */
  feeders?: { x: number; z: number; heading: number } | null;
}

/** The winter's things of the islands as one mesh named `winter-pack`. */
export function buildSkyWinterPack(scene: THREE.Scene, o: SkyWinterPackOptions): THREE.Mesh {
  const { groundY } = o;
  const parts: THREE.BufferGeometry[] = [];
  const trees = placeTrees().trees;
  for (const [x, z, r, h] of skyDrifts(trees)) parts.push(part(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), SNOW, m4(x, groundY(x, z) - 0.05, z, x * 0.7, r, h, r * 0.8)));
  // the sled: two blue runners curled at the front, a wooden seat
  {
    const { x, z, facing } = skySled(trees), y = groundY(x, z);
    const fx = Math.sin(facing), fz = Math.cos(facing), sx = Math.cos(facing), sz = -Math.sin(facing);
    for (const s of [-1, 1]) {
      parts.push(part(new THREE.BoxGeometry(0.05, 0.05, 1.1), RUNNER, m4(x + sx * s * 0.25, y + 0.04, z + sz * s * 0.25, facing)));
      parts.push(part(new THREE.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), RUNNER, m4(x + sx * s * 0.25 + fx * 0.55, y + 0.14, z + sz * s * 0.25 + fz * 0.55, facing + Math.PI / 2)));
      for (const k of [-0.35, 0.35]) parts.push(part(new THREE.BoxGeometry(0.04, 0.16, 0.04), RUNNER, m4(x + sx * s * 0.25 + fx * k, y + 0.12, z + sz * s * 0.25 + fz * k, facing)));
    }
    parts.push(part(new THREE.BoxGeometry(0.62, 0.05, 0.95), WOOD, m4(x, y + 0.22, z, facing)));
  }
  if (o.feeders) {
    const { x: cx, z: cz, heading } = o.feeders;
    for (const f of skyFeeders(cx, cz, heading)) {
      const y = groundY(f.x, f.z), ax = Math.cos(f.facing), az = -Math.sin(f.facing), bx = Math.sin(f.facing), bz = Math.cos(f.facing);
      parts.push(own(feederGeometry(), m4(f.x, y, f.z, f.facing)));
      for (let k = 0; k < GRAINS; k++) {
        const u = ((k % 3) - 1) * 0.3, v = (Math.floor(k / 3) - 1) * 0.2, gx = f.x + ax * u + bx * v, gz = f.z + az * u + bz * v;
        parts.push(own(grainGeometry(), m4(gx, y + FEEDER.h - FEEDER.rim, gz, f.facing + k * 1.3)));
      }
    }
  }
  return buildSeasonPack(scene, parts, 'winter-pack');
}
