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
import type { ReadPlace } from '../../game/worldtasks/signpost';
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
export const BIG_CAKES: readonly { readonly x: number; readonly z: number; readonly rot: number; readonly icing: `#${string}` }[] = [
  { x: 28, z: -8, rot: 0.3, icing: '#f7a8c8' }, { x: 31, z: 15, rot: 1.9, icing: '#7a4a2c' }, { x: 45, z: 21, rot: 3.6, icing: '#f6d65a' },
];
/** A big cake: two tiers of sponge under pink icing, a cherry on top; m. */
export const BIG_CAKE = { r: 1.1, low: 0.9, high: 0.7, top: 0.18 } as const;

export const EN_PLACES: readonly EnPlace[] = BIG_CAKES.map((p): EnPlace => ({ x: p.x, z: p.z, kind: 'cake', word: 'cake' }));

/**
 * The places of reading in the Sweet Land (LEARN-40, PLAY-42): the three big cakes by their icing - pink, chocolate,
 * yellow: names alike to read (a signpost of level 5), each its own to find.
 */
export const READ_PLACES: readonly ReadPlace[] = [
  { id: 'pink_cake', x: BIG_CAKES[0].x, z: BIG_CAKES[0].z, kind: 'cake', near: { uk: 'біля рожевого торта', ru: 'у розового торта' }, to: { uk: 'до рожевого торта', ru: 'к розовому торту' } },
  { id: 'chocolate_cake', x: BIG_CAKES[1].x, z: BIG_CAKES[1].z, kind: 'cake', near: { uk: 'біля шоколадного торта', ru: 'у шоколадного торта' }, to: { uk: 'до шоколадного торта', ru: 'к шоколадному торту' } },
  { id: 'yellow_cake', x: BIG_CAKES[2].x, z: BIG_CAKES[2].z, kind: 'cake', near: { uk: 'біля жовтого торта', ru: 'у жёлтого торта' }, to: { uk: 'до жовтого торта', ru: 'к жёлтому торту' } },
];

/**
 * The big cakes on the ground `groundY`: one group - the sponge and the cherries of all three merged by the style's shared
 * material, the icing of each in its colour - five draw calls for the three cakes.
 */
export function buildBigCakes(groundY: (x: number, z: number) => number): THREE.Group {
  const { r, low, high, top } = BIG_CAKE;
  const parts = {
    sponge: [new THREE.CylinderGeometry(r, r, low, 16).translate(0, low / 2, 0), new THREE.CylinderGeometry(r * 0.68, r * 0.68, high, 14).translate(0, low + high / 2, 0)],
    icing: [new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.16, 16).translate(0, low - 0.06, 0), new THREE.CylinderGeometry(r * 0.71, r * 0.71, 0.16, 14).translate(0, low + high - 0.06, 0)],
    cherry: [new THREE.SphereGeometry(top, 8, 6).translate(0, low + high + top * 0.8, 0)],
  };
  const at = (p: (typeof BIG_CAKES)[number]) => new THREE.Matrix4().makeRotationY(p.rot).setPosition(p.x, groundY(p.x, p.z), p.z);
  const merged = (key: keyof typeof parts, cakes: readonly (typeof BIG_CAKES)[number][]) => {
    const placed = cakes.flatMap((p) => parts[key].map((geo) => geo.clone().applyMatrix4(at(p))));
    const m = mergeGeometries(placed)!;
    placed.forEach((x) => x.dispose());
    return m;
  };
  const g = new THREE.Group();
  g.name = 'big-cakes';
  const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = name; mesh.castShadow = shadow; mesh.receiveShadow = true;
    g.add(mesh);
  };
  add('big-cakes-sponge', merged('sponge', BIG_CAKES), mat.cloth('#f3d9a4'), true);
  BIG_CAKES.forEach((p, i) => add(`big-cake-icing-${i}`, merged('icing', [p]), mat.cloth(p.icing), true));
  add('big-cakes-cherry', merged('cherry', BIG_CAKES), mat.glow('#e0303a', 0.25), false);
  Object.values(parts).flat().forEach((x) => x.dispose());
  return g;
}
