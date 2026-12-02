/**
 * Pip in the sea (Season 2, step 3, part B: WORLD-27; plan §2) and the places of his command here: he stands on a stone
 * between where she comes in (SPAWN) and the arch of the square, out of the ways to the residents; his command "Find a
 * big shell!" sends her to one of three big shells of mother-of-pearl round the square, 15-25 m from him, off the ways,
 * none toward the ship of Pantsyr (./en-places.test.ts holds them to the rule and to the sea's ground).
 */
import * as THREE from 'three';
import { mat } from '../../core/style';
import type { EnPlace } from '../../game/worldtasks/en-go';
import { shellGeometry } from './life';
import { SPAWN } from './layout';

/** Where Pip gives his commands here: his stone by the way in. */
export const EN_GIVEN = { x: 35.2, z: -3 } as const;
/** Pip on his stone, facing where she comes in. */
export const PIP_PLACE = { x: EN_GIVEN.x, z: EN_GIVEN.z, heading: Math.atan2(SPAWN.x - EN_GIVEN.x, SPAWN.z - EN_GIVEN.z) } as const;

/** The big shells: where each lies and how it is turned (no two look the same from the square). */
export const BIG_SHELLS: readonly { readonly x: number; readonly z: number; readonly rot: number }[] = [
  { x: 16.2, z: -5, rot: 0.6 }, { x: 27.2, z: -18, rot: 2.4 }, { x: 26.2, z: 17, rot: 4.1 },
];
/** A big shell: its scale over the garden's little scallop, so it is over 2 m long - seen from the square. */
export const BIG_SHELL_SCALE = 6;

export const EN_PLACES: readonly EnPlace[] = BIG_SHELLS.map((p): EnPlace => ({ x: p.x, z: p.z, kind: 'shell', word: 'shell' }));

/** The big shells on the ground `groundY`: one geometry, the pink mother-of-pearl of the style, a mesh each. */
export function buildBigShells(groundY: (x: number, z: number) => number): THREE.Mesh[] {
  const geo = shellGeometry('fan').scale(BIG_SHELL_SCALE, BIG_SHELL_SCALE, BIG_SHELL_SCALE);
  geo.computeBoundingSphere();
  const pearl = mat.glow('#f6d2e2', 0.12, { emissive: '#e8c8e0', flatShading: true });
  return BIG_SHELLS.map((p, i) => {
    const mesh = new THREE.Mesh(geo, pearl);
    mesh.name = `big-shell-${i}`;
    mesh.position.set(p.x, groundY(p.x, p.z), p.z); mesh.rotation.y = p.rot;
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  });
}
