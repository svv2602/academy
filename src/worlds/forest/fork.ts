/**
 * The fork of the way to the grove and the wonder of the forest (PLAY-60, the deferred episodes Д6; the customer's word of
 * 2026-12-04 «После цепочки (Recommended)»). Once Mudrena's chain is done, on the way from the maze to the squirrel
 * grove a short trail branches off: along it run a squirrel's paw prints; on the way on to the grove lies a feather of
 * the owlet's and a little heap of leaves stirs by it. Coming to the fork, the forest shows a wonder once a visit: an
 * acorn sprouts at the fork and lifts a lantern over the feather's way; when she has gone on, it sinks back. And once
 * Shustrik's chain is done, new prints of the squirrel wind between the roots into the cave under them (./roots.ts).
 *
 * Nothing here is recorded, nothing is a task: a walk's things to look at. Each shape is drawn only near its place (the
 * views over the village never draw them, the budget of the forest's draw calls: tools/forest-grey.mjs --budget).
 * The places are pure (`forkPlaces`, `rootPrints`): a test reads them in Node.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import { PATHS, ROOTS, ZONES, type Place } from './layout';
import { ROOTS_R } from './roots';

/** The way from the maze to the grove (./layout.ts PATHS): its last stretch, where the fork is. */
const WAY = PATHS.find((p) => p[0] === ZONES.maze && p[p.length - 1] === ZONES.grove)!;
/** Where on the last stretch of that way the fork is (0 - its bend, 1 - the grove). */
const FORK_T = 0.5;
/** rad: the trail of the prints leaves the way this much to the west; m: its length, and between two prints. */
const BRANCH_TURN = 0.95, BRANCH_L = 5.5, PRINT_STEP = 0.5;
/** m past the fork on the way to the grove: the feather, the stirring leaves (and how far off the way). */
const FEATHER_ON = 2.2, LEAVES_ON = 3.6, LEAVES_OFF = 1.1;
/** m: nearer the fork than this, the wonder begins (once a visit); farther than WONDER_AWAY it sinks back. */
export const WONDER_R = 4, WONDER_AWAY = 12;
/** s: the acorn sprouts and lifts the lantern in this long; it sinks back in SINK_S. */
export const GROW_S = 2.5, SINK_S = 1.5;
/** m: the lantern's height over the ground when it is up. */
const LANTERN_UP = 1.5;
/** m from the fork, from the roots: nearer, their shapes are drawn. */
export const FORK_SHOW_R = 26, ROOTS_SHOW_R = 22;

/** The fork's places: the fork, the way on to the grove, the trail's prints, the feather, the leaves, the acorn. */
export function forkPlaces() {
  const a = WAY[WAY.length - 2], b = WAY[WAY.length - 1];
  const at = { x: a.x + (b.x - a.x) * FORK_T, z: a.z + (b.z - a.z) * FORK_T };
  const l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
  const on = Math.atan2(dx, dz);
  // the trail: off the way to the west (the side away from the roots' cave, east of the way)
  const turn = on - BRANCH_TURN * Math.sign(dz || 1), tx = Math.sin(turn), tz = Math.cos(turn);
  const prints: (Place & { face: number })[] = [];
  for (let s = 0.8, i = 0; s <= BRANCH_L; s += PRINT_STEP, i++) {
    const side = (i % 2 ? 1 : -1) * 0.1;
    prints.push({ x: at.x + tx * s + tz * side, z: at.z + tz * s - tx * side, face: turn });
  }
  const feather = { x: at.x + dx * FEATHER_ON, z: at.z + dz * FEATHER_ON };
  const leaves = { x: at.x + dx * LEAVES_ON + dz * LEAVES_OFF, z: at.z + dz * LEAVES_ON - dx * LEAVES_OFF };
  // the acorn between the two ways, a step back from the fork: its lantern leans over the feather's way
  const back = { x: -(tx + dx) / 2, z: -(tz + dz) / 2 }, bl = Math.hypot(back.x, back.z) || 1;
  const acorn = { x: at.x - (back.x / bl) * 0.9, z: at.z - (back.z / bl) * 0.9 };
  return { at, on, turn, prints, feather, leaves, acorn };
}

/** The prints of the squirrel between the roots: from the way's side into the opening of the cave under them. */
export function rootPrints(): (Place & { face: number })[] {
  const fx = Math.sin(ROOTS.face), fz = Math.cos(ROOTS.face), out: (Place & { face: number })[] = [];
  const from = ROOTS_R + 3.2, to = ROOTS_R - 0.6;
  for (let s = from, i = 0; s >= to; s -= PRINT_STEP, i++) {
    // winding a little round the roots on the way in
    const wind = Math.sin(i * 0.7) * 0.35 + (i % 2 ? 0.1 : -0.1);
    out.push({ x: ROOTS.x + fx * s + fz * wind, z: ROOTS.z + fz * s - fx * wind, face: ROOTS.face + Math.PI });
  }
  return out;
}

/** A paw print: a pad and three toes, flat, its toes toward +z (as src/game/prints.ts lays them). */
function printGeo(): THREE.BufferGeometry {
  const parts = [new THREE.CircleGeometry(0.06, 8).translate(0, -0.02, 0)];
  for (const [x, z] of [[-0.05, 0.06], [0, 0.08], [0.05, 0.06]]) parts.push(new THREE.CircleGeometry(0.025, 6).translate(x, z, 0));
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()), false)!;
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return g.rotateX(-Math.PI / 2);
}
/** One mesh of `prints` laid on the ground (a plain colour, drawn over the ground): one draw call where it is seen. */
function printsMesh(prints: readonly (Place & { face: number })[], groundY: (x: number, z: number) => number, name: string): THREE.Mesh {
  const one = printGeo();
  const geo = mergeGeometries(prints.map((p) => one.clone().rotateY(p.face).translate(p.x, groundY(p.x, p.z) + 0.03, p.z)), false)!;
  one.dispose();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({ color: '#4a2f17', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.name = name; m.renderOrder = 1; m.visible = false;
  return m;
}

export interface ForkHost { readonly mudrenaDone: () => boolean; readonly shustrikDone: () => boolean }

export function createForkWonder(g: Game, scope: WorldScope, host: ForkHost) {
  const f = forkPlaces();
  const forkPrints = printsMesh(f.prints, g.groundY, 'fork-prints');
  const rootsPrints = printsMesh(rootPrints(), g.groundY, 'roots-prints');
  // the feather on the way to the grove, lying (white, its quill brown)
  const feather = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4).scale(0.7, 0.2, 3.2), new THREE.MeshStandardMaterial({ color: '#efe6d4', roughness: 0.8, flatShading: true }));
  feather.position.set(f.feather.x, g.groundY(f.feather.x, f.feather.z) + 0.04, f.feather.z); feather.rotation.y = f.on + 0.6;
  feather.name = 'fork-feather'; feather.visible = false;
  // the little heap of leaves that stirs by the way (the grove's orange)
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1).scale(1.1, 0.55, 1), new THREE.MeshStandardMaterial({ color: '#d27a30', roughness: 0.95, flatShading: true }));
  leaves.position.set(f.leaves.x, g.groundY(f.leaves.x, f.leaves.z), f.leaves.z);
  leaves.name = 'fork-leaves'; leaves.visible = false;
  // the wonder: a sprout out of the acorn, the lantern at its top (it glows: no light of its own, an emissive glass)
  const sprout = new THREE.Group();
  sprout.name = 'fork-lantern';
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#5aa83c', roughness: 0.8, flatShading: true }));
  const glass = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0).scale(1, 1.3, 1), new THREE.MeshStandardMaterial({ color: '#ffe9a0', emissive: '#ffc94a', emissiveIntensity: 1.2, roughness: 0.4 }));
  sprout.add(stalk, glass);
  sprout.position.set(f.acorn.x, g.groundY(f.acorn.x, f.acorn.z), f.acorn.z);
  sprout.visible = false;
  // the lantern leans over the feather's way
  const lean = Math.atan2(f.feather.x - f.acorn.x, f.feather.z - f.acorn.z);
  const shapes: THREE.Object3D[] = [forkPrints, rootsPrints, feather, leaves, sprout];
  for (const m of shapes) g.scene.add(m);
  scope.own(() => {
    for (const m of shapes) { g.scene.remove(m); m.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); } }); }
  });

  // the wonder: 'wait' - not yet this visit; 'grow' - sprouting (k 0..1), 'up' - the lantern lit, 'sink', 'done' - over this visit
  let wonder: 'wait' | 'grow' | 'up' | 'sink' | 'done' = 'wait', k = 0, stir = 0, shownTimes = 0;
  const setSprout = (v: number) => {
    sprout.visible = v > 0.001;
    stalk.scale.set(1, Math.max(0.001, v * LANTERN_UP), 1);
    stalk.rotation.set(0, 0, 0);
    sprout.rotation.set(0, lean, 0);
    stalk.rotation.x = 0.35 * v;
    // the glass at the stalk's top, leaning with it
    glass.position.set(0, Math.cos(0.35 * v) * v * LANTERN_UP, Math.sin(0.35 * v) * v * LANTERN_UP);
    glass.scale.setScalar(Math.max(0.001, v));
  };
  return {
    update(dt: number, time: number, canMove: boolean) {
      const hp = g.hero.root.position;
      const toFork = Math.hypot(hp.x - f.at.x, hp.z - f.at.z), toRoots = Math.hypot(hp.x - ROOTS.x, hp.z - ROOTS.z);
      const forkOn = host.mudrenaDone() && toFork < FORK_SHOW_R;
      forkPrints.visible = feather.visible = leaves.visible = forkOn;
      rootsPrints.visible = host.shustrikDone() && toRoots < ROOTS_SHOW_R;
      // the leaves stir now and then
      if (forkOn) {
        stir = (stir + dt) % 2.6;
        const s = stir < 0.5 ? Math.sin(stir * 25) * (0.5 - stir) * 0.25 : 0;
        leaves.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
        leaves.rotation.y = s;
      }
      // the wonder, once a visit: she comes to the fork with nothing else on
      if (wonder === 'wait' && forkOn && canMove && !g.busy && toFork < WONDER_R) { wonder = 'grow'; k = 0; shownTimes++; sfx('chime'); g.sparks.burst(g.above(sprout.position, 0.2), '#ffe9a0', 16, 2); }
      if (wonder === 'grow') { k = Math.min(1, k + dt / GROW_S); if (k >= 1) wonder = 'up'; }
      if (wonder === 'up' && toFork > WONDER_AWAY) wonder = 'sink';
      if (wonder === 'sink') { k = Math.max(0, k - dt / SINK_S); if (k <= 0) wonder = 'done'; }
      if (wonder !== 'wait') setSprout(wonder === 'done' ? 0 : k);
      if (wonder === 'up') { glass.rotation.y = time * 1.2; (glass.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + Math.sin(time * 3) * 0.25; }
    },
    /** For the walkthrough (?debug): the places, the wonder's state. */
    debug: {
      at: { ...f.at }, feather: { ...f.feather }, acorn: { ...f.acorn }, prints: f.prints.length, roots: rootPrints().length,
      state: () => ({ wonder, k, times: shownTimes, prints: forkPrints.visible, roots: rootsPrints.visible, lantern: sprout.visible }),
    },
  };
}
