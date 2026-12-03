/**
 * The forest's place of its potion (part C2b of the cauldron, src/game/potion-place.ts; the README of
 * idea/proposal/cauldron-role-2026-11-28: «светлячки освещают нору, в ней находка»): a burrow at the roots of the owl's
 * tree, on the side away from its hollow, its dark mouth turned to the owl's glade. With the potion of the fireflies
 * acting, the fireflies gather into it as she comes near; at its mouth it lights up warm and gives its find - two
 * bilberries for the stash and five stars. Taken, it stays lit. While the worlds' potions wait (WORLD_POTIONS off) the
 * burrow is not there at all: the forest as it was, its draw calls as they were.
 *
 * While it waits, someone blinks in it (PLAY-48, the burrow, the cauldron and back): two eyes look out of the dark mouth
 * now and then, and the cat, from a ring past its foot, wonders at them - fireflies would light it (./index.ts).
 *
 * One mesh - the mound, its mouth and the eyes in it, their colours written again in place as they look out and as it
 * lights - drawn only within SHOW_R of her: the forest is at its budget of draw calls (TECH-06, 112, its owl's glade
 * looking at the village), so one call there and none elsewhere.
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
/**
 * Where she stands at its foot (the walkthrough's item, src/game/potion-item.ts): before its mouth on the glade's side,
 * 1 m out from the mouth (within TAKE_R of it).
 */
export function burrowFoot() {
  const out = MOUTH_OUT + 1;
  return { x: BURROW.x + Math.sin(BURROW.face) * out, z: BURROW.z + Math.cos(BURROW.face) * out };
}
/** m: she takes it this near its mouth; the fireflies gather from this far; it is drawn from this far. */
export const TAKE_R = 1.4, GATHER_R = 7, SHOW_R = 32;
/** m: its `mouth` (the place's `at`) this far out from the mound's middle, along `face`. */
export const MOUTH_OUT = 1.5;
/** The mouth dark, and lit. */
export const DARK = '#170d07', LIT = '#ffcf5a';
/**
 * What she changed in the forest and it keeps (PLAY-46, src/game/marks.ts): the burrow's mark, `lit` since the day the
 * fireflies lit it (PLAY-48; the book's page of what changed in the worlds reads it).
 */
export const BURROW_MARK = 'burrow', BURROW_LIT = 'lit';
/** The eyes in the dark mouth when they look out (PLAY-48: someone blinks in the burrow while it waits for the fireflies). */
export const EYES = '#ffe066';
/** m from the mouth: the cat wonders at the eyes when she is this far, not nearer (at its foot the place's own word). */
export const PEEK_NEAR = 3, PEEK_FAR = 9;
/** s: the eyes look out for EYES_OPEN of every EYES_EVERY, shut a moment in the middle (a blink). */
export const EYES_EVERY = 4, EYES_OPEN = 1.4, EYES_BLINK = 0.12;
/** Whether the eyes are open at game time `t` (seconds). */
export function eyesOpen(t: number): boolean {
  const p = ((t % EYES_EVERY) + EYES_EVERY) % EYES_EVERY, from = EYES_EVERY - EYES_OPEN, mid = from + EYES_OPEN / 2;
  return p >= from && Math.abs(p - mid) > EYES_BLINK / 2;
}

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

/** Its mouth: an oval at the front of the mound, facing +z (turned to `face` by the group), in the colour `c`. */
export function mouthGeometry(c: string = DARK): THREE.BufferGeometry {
  const rim = new THREE.CircleGeometry(0.32, 14).scale(1.2, 0.8, 1).translate(0, 0.27, 1.07);
  const inner = new THREE.CircleGeometry(0.2, 10).scale(1.1, 0.8, 1).translate(0, 0.26, 0.94);
  const g = mergeGeometries([rim, inner], false)!;
  const col = new THREE.Color(c), n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [col.r, col.g, col.b]).flat(), 3));
  g.deleteAttribute('uv');
  return g;
}

/** The eyes deep in the mouth, in front of its inner oval: two small dots, dark as the mouth until they look out. */
export function eyesGeometry(): THREE.BufferGeometry {
  const eye = (x: number) => new THREE.CircleGeometry(0.035, 8).translate(x, 0.27, 0.95);
  const g = mergeGeometries([eye(-0.075), eye(0.075)], false)!;
  const col = new THREE.Color(DARK), n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [col.r, col.g, col.b]).flat(), 3));
  g.deleteAttribute('uv');
  return g;
}

export interface Burrow {
  readonly group: THREE.Group;
  /** Lit (taken) or dark. */
  light(on: boolean): void;
  /** The eyes look out of the dark mouth, or not (lit - they are part of the light). */
  eyes(open: boolean): void;
  /** The eyes look out now (?debug). */
  looking(): boolean;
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
  const body = moundGeometry();
  body.deleteAttribute('uv');
  // one mesh: the mound, its mouth and the eyes in it (the forest is at its budget of draw calls)
  const mouth = mouthGeometry(), eyesAt = body.getAttribute('position').count + mouth.getAttribute('position').count;
  const merged = mergeGeometries([body, mouth, eyesGeometry()], false)!, from = body.getAttribute('position').count;
  const mound = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  mound.castShadow = false; mound.receiveShadow = true;
  group.add(mound);
  const colours = merged.getAttribute('color') as THREE.BufferAttribute;
  let now = DARK, look = false;
  const paint = (start: number, end: number, c: THREE.Color) => {
    for (let i = start; i < end; i++) colours.setXYZ(i, c.r, c.g, c.b);
    colours.needsUpdate = true;
  };
  group.visible = false;
  const at = new THREE.Vector3(Math.sin(BURROW.face), 0, Math.cos(BURROW.face)).multiplyScalar(MOUTH_OUT).add(group.position);
  return {
    group,
    // the mouth's vertices written again in place (no new mesh, no new call)
    light(on) {
      now = on ? LIT : DARK;
      look = false;
      paint(from, colours.count, new THREE.Color(now));
    },
    // only the eyes' vertices, and only on a change: no upload every frame
    eyes(open) {
      if (now === LIT || open === look) return;
      look = open;
      paint(eyesAt, colours.count, new THREE.Color(open ? EYES : DARK));
    },
    looking: () => look,
    show(on) { group.visible = on; },
    mouth: at,
    colour: () => now,
  };
}
