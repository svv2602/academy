/**
 * Pip in the sky (Season 2, step 3, part B: WORLD-27; plan §2) and the places of his command and of the signpost here. The
 * castle island is small (16 m) and the other islands 96 m off, so the ring of 15-25 m lies on the bridges: Pip stands
 * by the arch of the Great Tree; his command "Find a white cloud!" sends her to one of three white clouds hanging by the
 * bridges to the windmills, the pier and the observatory, where she stands on the deck beside it; the signpost at the
 * crossing of the bridges in the island's middle (SIGN_POST) shows the ways to those three islands - each board's place
 * the beginning of its bridge (./en-places.test.ts holds them to the rule and to the islands).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EnPlace } from '../../game/worldtasks/en-go';
import type { ReadPlace } from '../../game/worldtasks/signpost';
import { TREE_ARCH, ZONES } from './layout';

/** Where she comes out of the arch (./hub-way.ts FROM_HUB, taken of the layout here). */
const ARCH_FACING = Math.atan2(ZONES.castle.x - TREE_ARCH.x, ZONES.castle.z - TREE_ARCH.z);
export const ARCH_OUT = { x: TREE_ARCH.x + Math.sin(ARCH_FACING) * 7, z: TREE_ARCH.z + Math.cos(ARCH_FACING) * 7 } as const;
/** Where Pip gives his commands here: by the arch, between the easel and where she appears. */
export const EN_GIVEN = { x: 6, z: 7 } as const;
export const PIP_PLACE = { x: EN_GIVEN.x, z: EN_GIVEN.z, heading: Math.atan2(ARCH_OUT.x - EN_GIVEN.x, ARCH_OUT.z - EN_GIVEN.z) } as const;

/** The white clouds of his command: where she stands on the deck by each, and on which side of the bridge it hangs. */
export const WHITE_CLOUDS: readonly { readonly x: number; readonly z: number; readonly side: readonly [number, number] }[] = [
  { x: 27, z: 0, side: [0, 3.2] }, { x: 0, z: 27, side: [-3.2, 0] }, { x: 1, z: -17, side: [3.2, 0] },
];
export const EN_PLACES: readonly EnPlace[] = WHITE_CLOUDS.map((p): EnPlace => ({ x: p.x, z: p.z, kind: 'cloud', word: 'cloud' }));

/**
 * The white clouds by the bridges, over the deck's height `groundY`: three puffs each, one geometry (position and normal).
 * Drawn in one mesh with the things of Chirika's letters (./letter.ts): the sky's frame has no call to spare.
 */
export function whiteCloudsGeometry(groundY: (x: number, z: number) => number): THREE.BufferGeometry {
  const puffs = [[0, 0, 0, 1.1], [0.9, 0.2, 0.3, 0.8], [-0.9, 0.1, -0.2, 0.75]] as const;
  const geos = WHITE_CLOUDS.flatMap((c) => puffs.map(([dx, dy, dz, r]) => {
    const g = new THREE.SphereGeometry(r, 10, 7).translate(c.x + c.side[0] + dx, groundY(c.x, c.z) + 1.2 + dy, c.z + c.side[1] + dz);
    g.deleteAttribute('uv');
    return g;
  }));
  const geo = mergeGeometries(geos)!;
  geos.forEach((g) => g.dispose());
  return geo;
}

/**
 * Where the grandpa's airship is moored (WORLD-28, plan §3.1): over the sea of clouds by the castle island's south-west
 * edge, between the bridges to the pier and to the dragon - seen from the island, out of everyone's way.
 */
export const AIRSHIP_MOORING = { x: -12.5, z: 12.5, heading: -Math.PI / 4 } as const;

/** The signpost at the crossing of the bridges: in the island's middle, out of the bridges' lines. */
export const SIGN_POST = { x: -2, z: -2 } as const;
/** The places of reading in the sky: the ways to the islands - the beginning of each bridge, past the island's edge (`go`). */
export const READ_PLACES: readonly ReadPlace[] = [
  { id: 'mills', x: 20, z: 0, kind: 'mill', near: { uk: 'біля млинів', ru: 'у мельниц' }, to: { uk: 'до млинів', ru: 'к мельницам' }, go: true },
  { id: 'pier', x: 0, z: 20, kind: 'pier', near: { uk: 'біля причалу', ru: 'у причала' }, to: { uk: 'до причалу', ru: 'к причалу' }, go: true },
  { id: 'observatory', x: 0, z: -20, kind: 'tower', near: { uk: 'біля обсерваторії', ru: 'у обсерватории' }, to: { uk: 'до обсерваторії', ru: 'к обсерватории' }, go: true },
];
