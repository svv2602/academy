/**
 * The grass of the forest (the liveliness of worlds 2-5, 2026-12-06): wind-blown tufts on the glades and along the paths,
 * in the forest's evening colours - the first world's tufts (src/game/meadow/meadow.ts `tuftParts`), placed here.
 *
 * A pool round the heroine, not a pack for the whole map: the forest's frame is near its triangles (650 thousand on q2,
 * the centre to the village 614 before the grass), and a tuft is 10 triangles - the 9 000 places of the map would be
 * 90 thousand. One InstancedMesh of POOL copies, put from the places within RADIUS of her each time she has gone STEP m:
 * one draw call, no shadow, POOL x 10 triangles at most, whatever the map holds.
 */
import * as THREE from 'three';
import { tuftParts, type TuftLook } from '../../game/meadow/meadow';
import { inTask } from '../../game/worldtasks/blockers';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { mulberry32 } from '../../core/util';
import { HALF, OWL_TREE, ZONES, inMaze } from './layout';
import { colliders, height, pathDist, streamDist } from './terrain';

/** Copies of the pool; m round her they are taken from; m she goes before they are taken again. */
export const POOL = 1200, RADIUS = 16, STEP = 2;
/** Places over the map: the glades (within GLADE m of a zone's middle) and the edges of the paths (EDGE m off the middle). */
export const PLACES = 9000, GLADE = 14, EDGE = [1, 4] as const;
/** The forest's evening grass: moss at the root, a warm green at the tips, a little darker than the valley's. */
export const FOREST_TUFT: TuftLook = { base: '#3f7a35', tip: '#8fbf52', height: [0.18, 0.22], hue: [0.22, 0.07], sat: 0.3, light: [0.74, 0.16], sway: 3.2 };

export interface Spot { x: number; z: number; s: number; rot: number; tint: THREE.Color }
/** The cells of the places' grid, m (a lookup round her reads the 9 cells or so within RADIUS). */
const CELL = 8;

/** Where tufts grow, deterministic: on the glades and the paths' edges, never on a path, in the stream, the maze or what stands. */
export function placeGrass(clear: readonly { x: number; z: number; r: number }[] = [], seed = 41): Spot[] {
  const rnd = mulberry32(seed), out: Spot[] = [];
  const zones = Object.values(ZONES);
  for (let tries = 0; out.length < PLACES && tries < PLACES * 30; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 2), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const d = pathDist(x, z), glade = zones.some((p) => Math.hypot(p.x - x, p.z - z) < GLADE);
    if (d < EDGE[0] || (!glade && d > EDGE[1])) continue;
    if (streamDist(x, z) < 1.2 || inMaze(x, z, 1) || Math.hypot(OWL_TREE.x - x, OWL_TREE.z - z) < 2.5) continue;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.15)) continue;
    if (clear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) continue;
    const L = FOREST_TUFT;
    out.push({ x, z, s: 0.8 + rnd() * 0.9, rot: rnd() * 6.28, tint: new THREE.Color().setHSL(L.hue![0] + rnd() * L.hue![1], L.sat!, L.light![0] + rnd() * L.light![1]) });
  }
  return out;
}

export interface Grass {
  readonly mesh: THREE.InstancedMesh;
  /**
   * Every frame: where she is, and the task open in the world (src/game/worldtasks/core.ts worldTaskOf), if any; the pool
   * is taken anew once she has gone STEP m or the task changed. No tuft on the place of an open task: the steps of
   * Mudrena lie on the ground (the walkthrough's check of what stands on a task, tools/world-pass.mjs insideProblems).
   * Returns how many copies are drawn.
   */
  near(x: number, z: number, task?: WorldTaskShow | null): number;
}

export function buildGrass(scene: THREE.Scene, spots: readonly Spot[]): Grass {
  const { geo, mat } = tuftParts(FOREST_TUFT, mulberry32(5));
  const mesh = new THREE.InstancedMesh(geo, mat, POOL);
  mesh.name = 'forest-grass'; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true;
  mesh.setColorAt(0, new THREE.Color());
  scene.add(mesh);
  const grid = new Map<string, Spot[]>();
  for (const s of spots) { const k = `${Math.floor(s.x / CELL)},${Math.floor(s.z / CELL)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(s); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  let lx = Infinity, lz = Infinity, was: WorldTaskShow | null = null;
  const at = new THREE.Vector3();
  const near = (x: number, z: number, task: WorldTaskShow | null = null) => {
    if (Math.hypot(x - lx, z - lz) < STEP && task === was) return mesh.count;
    lx = x; lz = z; was = task;
    const found: { s: Spot; d: number }[] = [];
    const c0 = Math.floor((x - RADIUS) / CELL), c1 = Math.floor((x + RADIUS) / CELL), r0 = Math.floor((z - RADIUS) / CELL), r1 = Math.floor((z + RADIUS) / CELL);
    for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) {
      for (const s of grid.get(`${cx},${cz}`) ?? []) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < RADIUS && !(task && inTask(task, at.set(s.x, height(s.x, s.z), s.z)))) found.push({ s, d });
      }
    }
    // more places than copies: the nearest
    if (found.length > POOL) found.sort((a, b) => a.d - b.d);
    const n = Math.min(POOL, found.length);
    for (let i = 0; i < n; i++) {
      const s = found[i].s;
      mesh.setMatrixAt(i, m4.compose(p.set(s.x, height(s.x, s.z) - 0.05, s.z), q.setFromAxisAngle(up, s.rot), sc.setScalar(s.s)));
      mesh.setColorAt(i, s.tint);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return n;
  };
  return { mesh, near };
}
