/**
 * The forest's place of its potion (part C2b of the cauldron, src/game/potion-place.ts; the README of
 * idea/proposal/cauldron-role-2026-11-28: «светлячки освещают нору, в ней находка»): a burrow at the roots of the owl's
 * tree, on the side away from its hollow, its dark mouth turned to the owl's glade. With the potion of the fireflies
 * acting, the fireflies gather into it as she comes near; at its mouth it lights up warm and gives its find - two
 * bilberries for the stash and five stars. Taken, it stays lit. While the worlds' potions wait (WORLD_POTIONS off) the
 * burrow is not there at all: the forest as it was, its draw calls as they were.
 *
 * Two meshes, drawn only within SHOW_R of her (the mound lit by the sun, the mouth unlit): the forest is near its
 * budget of draw calls (TECH-06, 112), so they cost nothing elsewhere.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OWL_TREE, ZONES } from './layout';

/**
 * Where: beside the owl's tree, 3.4 m off its trunk across the way to the owl's glade and 1 m nearer that glade, so that
 * the trunk is never between its mouth and the glade (its hollow faces the glade); `face` - its mouth's heading, to the glade.
 */
export const BURROW = (() => {
  const l = Math.hypot(ZONES.owl.x - OWL_TREE.x, ZONES.owl.z - OWL_TREE.z), ux = (ZONES.owl.x - OWL_TREE.x) / l, uz = (ZONES.owl.z - OWL_TREE.z) / l;
  const x = OWL_TREE.x - uz * 3.4 + ux, z = OWL_TREE.z + ux * 3.4 + uz;
  return { x, z, face: Math.atan2(ZONES.owl.x - x, ZONES.owl.z - z) };
})();
/** m: she takes it this near its mouth; the fireflies gather from this far; it is drawn from this far. */
export const TAKE_R = 1.4, GATHER_R = 7, SHOW_R = 32;
/** The mouth dark, and lit. */
export const DARK = '#170d07', LIT = '#ffcf5a';

/** The mound of earth over the burrow: a low lumpy half-dome, its colours by height (earth, moss on top). */
export function moundGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.7, 1.1);
  const pos = g.getAttribute('position'), col: number[] = [], c = new THREE.Color(), earth = new THREE.Color('#6b4a2f'), moss = new THREE.Color('#5d7a3e');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setXYZ(i, pos.getX(i) * (1 + Math.sin(i * 1.7) * 0.06), y, pos.getZ(i));
    c.copy(earth).lerp(moss, Math.max(0, (y - 0.4) / 0.3));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Its mouth: a dark oval at the front of the mound, a little sunk into it, facing +z (turned to `face` by the group). */
export function mouthGeometry(): THREE.BufferGeometry {
  const rim = new THREE.CircleGeometry(0.32, 14).scale(1.2, 0.8, 1).translate(0, 0.27, 1.07);
  const inner = new THREE.CircleGeometry(0.2, 10).scale(1.1, 0.8, 1).translate(0, 0.26, 0.94);
  return mergeGeometries([rim, inner], false)!;
}

export interface Burrow {
  readonly group: THREE.Group;
  /** Lit (taken) or dark. */
  light(on: boolean): void;
  /** Drawn only near her and only while the places are on. */
  show(on: boolean): void;
  /** Its mouth, in the world: the place's `at`. */
  readonly mouth: THREE.Vector3;
  /** The colour of its mouth now (?debug). */
  colour(): string;
}

export function createBurrow(groundY: (x: number, z: number) => number): Burrow {
  const group = new THREE.Group();
  group.name = 'potion-burrow';
  group.position.set(BURROW.x, groundY(BURROW.x, BURROW.z) - 0.05, BURROW.z);
  group.rotation.y = BURROW.face;
  const mound = new THREE.Mesh(moundGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  mound.castShadow = false; mound.receiveShadow = true;
  const mouthMat = new THREE.MeshBasicMaterial({ color: DARK });
  const mouth = new THREE.Mesh(mouthGeometry(), mouthMat);
  group.add(mound, mouth);
  group.visible = false;
  const at = new THREE.Vector3(Math.sin(BURROW.face), 0, Math.cos(BURROW.face)).multiplyScalar(1.5).add(group.position);
  return {
    group,
    // the material drawn now: the quality pass may have put a copy in its place (src/core/quality)
    light(on) { (mouth.material as THREE.MeshBasicMaterial).color.set(on ? LIT : DARK); },
    show(on) { group.visible = on; },
    mouth: at,
    colour: () => `#${(mouth.material as THREE.MeshBasicMaterial).color.getHexString()}`,
  };
}
