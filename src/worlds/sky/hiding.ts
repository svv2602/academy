/**
 * What hides the mysterious stars of the sky (PLAY-24, src/game/mystery-hide.ts): a cloud bush in front of each of the
 * first hidden places (./layout.ts MYSTERY_ROCKS) - the islands' bush, larger - and the buildings of the islands: the
 * castle's walls, the observatory's tower, the windmills' towers. Pure: the bushes are drawn of these very numbers
 * (./scenery.ts), and the test of the places (./mystery.test.ts) looks from the ways through them.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HideWorld, Occluder } from '../../game/mystery-hide';
import { CASTLE, MILL, MILLS, MYSTERY_ROCK, MYSTERY_ROCKS, OBSERVATORY, PATHS } from './layout';
import { height } from './terrain';

/**
 * What surely hides, of a cloud bush: the islands' bush is an icosahedron of 0.7 m scaled (1.2, 0.8, 1.2) with its
 * middle 0.45 over its foot; inside it the ellipsoid of its inscribed sphere - two short round bodies within its
 * section at its middle and halfway up.
 */
export const bushOccluders = (p: { x: number; z: number }): Occluder[] => [
  { x: p.x, z: p.z, r: 0.95 * 0.667 * MYSTERY_ROCK.w, top: 0.45 * MYSTERY_ROCK.h },
  { x: p.x, z: p.z, r: 0.95 * 0.578 * MYSTERY_ROCK.w, top: 0.672 * MYSTERY_ROCK.h },
];
/**
 * The solid heart of a cloud bush drawn with the kit's leaves round it (./scenery.ts bigBushes): exactly what hides of it,
 * bushOccluders, a little wider (its 16 faces stand outside their circles) and from under the ground, with a low dome on
 * top. The leaves are cut out and let light through; this does not, and it is small enough to be inside them.
 */
export const HEART_SEGMENTS = 16;
export function bushHeart(): THREE.BufferGeometry {
  const [low, high] = bushOccluders({ x: 0, z: 0 }), out = 1.03 / Math.cos(Math.PI / HEART_SEGMENTS), foot = -1;
  const parts = [
    new THREE.CylinderGeometry(low.r * out, low.r * out, low.top - foot, HEART_SEGMENTS).translate(0, (low.top + foot) / 2, 0),
    new THREE.CylinderGeometry(high.r * out, high.r * out, high.top - foot, HEART_SEGMENTS).translate(0, (high.top + foot) / 2, 0),
    new THREE.SphereGeometry(high.r * out, HEART_SEGMENTS, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, high.top, 0),
  ].map((g) => g.toNonIndexed());
  return mergeGeometries(parts, false)!;
}
/** The buildings: the castle's walls (a box 1.6 r across, 4.5 m high), the observatory's tower, the windmills' towers. */
export const BUILDINGS: readonly Occluder[] = [
  { x: CASTLE.x, z: CASTLE.z, r: CASTLE.r * 0.8 * 0.95, top: 4.4 },
  { x: OBSERVATORY.x, z: OBSERVATORY.z, r: OBSERVATORY.r * 0.92, top: 12 },
  ...MILLS.map((m) => ({ x: m.x, z: m.z, r: MILL.towerR * 0.9, top: MILL.towerH - 0.5 })),
];
/** The sky as the check of a hidden star sees it: its ways, its islands, its bushes and buildings. */
export const HIDE: HideWorld = { paths: PATHS, height, occluders: [...MYSTERY_ROCKS.flatMap(bushOccluders), ...BUILDINGS] };
/** m: she is held this far from a cloud bush's middle (its widest is 0.84 of its width: her own radius makes up the rest). */
export const BUSH_WALL = 0.75 * MYSTERY_ROCK.w;
