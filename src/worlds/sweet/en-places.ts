/**
 * Pip in the Sweet Land (Season 2, step 3, part B: WORLD-27; plan §2) and the places of his command here: he stands by the
 * arch of the Great Tree on the square of the carousel, beside its passage as in the forest; his command "Go to the big
 * cake!" sends her to one of three big cakes on posts, 15-25 m from him, off the ways, clear of the residents, the
 * river and the things of the land (./en-places.test.ts holds them to the rule and to the land's ground).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from '../../core/style';
import type { EnPlace } from '../../game/worldtasks/en-go';
import { TREE_ARCH, ZONES } from './layout';

/** The arch's turn and where she comes out of it (./hub-way.ts FACING and FROM_HUB, taken of the layout here). */
const ARCH_FACING = Math.atan2(ZONES.square.x - TREE_ARCH.x, ZONES.square.z - TREE_ARCH.z);
export const ARCH_OUT = { x: TREE_ARCH.x + Math.sin(ARCH_FACING) * 7, z: TREE_ARCH.z + Math.cos(ARCH_FACING) * 7 } as const;
/** Pip beside the arch, not in its passage (as in the forest: 3.2 m to its side, 1 m out), facing where she comes out. */
const PIP_ASIDE = 3.2, PIP_AHEAD = 1;
const px = TREE_ARCH.x - Math.cos(ARCH_FACING) * PIP_ASIDE + Math.sin(ARCH_FACING) * PIP_AHEAD;
const pz = TREE_ARCH.z + Math.sin(ARCH_FACING) * PIP_ASIDE + Math.cos(ARCH_FACING) * PIP_AHEAD;
/** Where Pip gives his commands here: his post by the arch. */
export const EN_GIVEN = { x: Math.round(px * 10) / 10, z: Math.round(pz * 10) / 10 } as const;
export const PIP_PLACE = { x: EN_GIVEN.x, z: EN_GIVEN.z, heading: Math.atan2(ARCH_OUT.x - EN_GIVEN.x, ARCH_OUT.z - EN_GIVEN.z) } as const;

/** The big cakes: where each stands and how it is turned. */
export const BIG_CAKES: readonly { readonly x: number; readonly z: number; readonly rot: number }[] = [
  { x: 28, z: -8, rot: 0.3 }, { x: 31, z: 15, rot: 1.9 }, { x: 45, z: 21, rot: 3.6 },
];
/** A big cake: two tiers of sponge under pink icing, a cherry on top; m. */
export const BIG_CAKE = { r: 1.1, low: 0.9, high: 0.7, top: 0.18 } as const;

export const EN_PLACES: readonly EnPlace[] = BIG_CAKES.map((p): EnPlace => ({ x: p.x, z: p.z, kind: 'cake', word: 'cake' }));

/**
 * The big cakes on the ground `groundY`: one group of three meshes - the sponge, the icing and the cherries of all three
 * merged by the style's shared material - three draw calls for the three cakes.
 */
export function buildBigCakes(groundY: (x: number, z: number) => number): THREE.Group {
  const { r, low, high, top } = BIG_CAKE;
  const parts = {
    sponge: [new THREE.CylinderGeometry(r, r, low, 16).translate(0, low / 2, 0), new THREE.CylinderGeometry(r * 0.68, r * 0.68, high, 14).translate(0, low + high / 2, 0)],
    icing: [new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.16, 16).translate(0, low - 0.06, 0), new THREE.CylinderGeometry(r * 0.71, r * 0.71, 0.16, 14).translate(0, low + high - 0.06, 0)],
    cherry: [new THREE.SphereGeometry(top, 8, 6).translate(0, low + high + top * 0.8, 0)],
  };
  const paint = { sponge: mat.cloth('#f3d9a4'), icing: mat.cloth('#f7a8c8'), cherry: mat.glow('#e0303a', 0.25) };
  const g = new THREE.Group();
  g.name = 'big-cakes';
  for (const key of ['sponge', 'icing', 'cherry'] as const) {
    const placed = BIG_CAKES.flatMap((p) => parts[key].map((geo) => {
      const m = new THREE.Matrix4().makeRotationY(p.rot).setPosition(p.x, groundY(p.x, p.z), p.z);
      return geo.clone().applyMatrix4(m);
    }));
    const merged = mergeGeometries(placed)!;
    placed.forEach((x) => x.dispose());
    const mesh = new THREE.Mesh(merged, paint[key]);
    mesh.name = `big-cakes-${key}`;
    mesh.castShadow = key !== 'cherry'; mesh.receiveShadow = true;
    g.add(mesh);
  }
  Object.values(parts).flat().forEach((x) => x.dispose());
  return g;
}
