/**
 * The prints of the squirrel between the roots (PLAY-60, once Shustrik's chain is done): from the way's side into the
 * opening of the cave under the roots (./roots.ts). The fork of the way to the grove, its trail, feather and wonder went
 * out of the game on 2026-12-15; the prints stay. Nothing here is recorded, nothing is a task. Drawn only near the roots
 * (the views over the village never draw them, the budget of the forest's draw calls: tools/forest-grey.mjs --budget).
 * The places are pure (`rootPrints`): a test reads them in Node.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import { ROOTS, type Place } from './layout';
import { ROOTS_R } from './roots';

/** m, between two prints. */
const PRINT_STEP = 0.5;
/** m from the roots: nearer, the prints are drawn. */
export const ROOTS_SHOW_R = 22;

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

export function createRootPrints(g: Game, scope: WorldScope, host: { readonly shustrikDone: () => boolean }) {
  const rootsPrints = printsMesh(rootPrints(), g.groundY, 'roots-prints');
  g.scene.add(rootsPrints);
  scope.own(() => { g.scene.remove(rootsPrints); rootsPrints.geometry.dispose(); (rootsPrints.material as THREE.Material).dispose(); });
  return {
    update() {
      const hp = g.hero.root.position;
      rootsPrints.visible = host.shustrikDone() && Math.hypot(hp.x - ROOTS.x, hp.z - ROOTS.z) < ROOTS_SHOW_R;
    },
    /** For the walkthrough (?debug): the number of prints and whether they are drawn. */
    debug: { roots: rootPrints().length, state: () => ({ roots: rootsPrints.visible }) },
  };
}
