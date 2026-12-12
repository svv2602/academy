/**
 * The things of the forest's winter (WORLD-31 step 4, docs/worlds/seasons.md «Бюджет»: the things of a season in one pack
 * a place): drifts of snow round the glades, a sled on the central glade, and Shustrik's heap of nuts by his tree once his
 * request of the winter is done (its sticker in the save) - one geometry of vertex colours under one material: one draw
 * call, no shadow, built once on the entry into the winter. Its colours are its own: no snow of the shader on it.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from '../../core/style';
import { mulberry32 } from '../../core/util';
import { KERB_KINDS } from './kerb';
import { ZONES, inMaze, type Place } from './layout';
import { PLANTS } from './undergrowth';
import { colliders, pathDist, streamDist } from './terrain';

/** The key of the forest's winter in the map of the year (`save.year`): its sticker, the cat's word said. */
export const WINTER_KEY = 'forest:winter';

/**
 * The kinds of the undergrowth under the snow in the winter (indices of its geometries: the pack's plants, then the
 * kerb's): the flowers, the berries, the kerb's leaves, clover and flowers. The bushes, the plants, the mossy stones and
 * logs, the pebbles and the mushrooms stand out of it.
 */
export function winterUnder(plants: number): Set<number> {
  const k = (name: string) => PLANTS.findIndex((p) => p[0] === name);
  return new Set([k('plants/Flowers'), k('plants/BushBerries_1'), ...['leaves', 'clover', 'flowers'].map((n) => plants + KERB_KINDS.findIndex((x) => x[0] === n))]);
}

/** Drifts round each glade: how many, m from its middle, and how far off a path, the stream and what stands. */
export const DRIFT = { perZone: 3, at: [6, 10] as const, path: 3, stream: 3, stands: 1.2 };
/** The sled on the central glade: m from its middle, which way. */
export const SLED_AT = { dx: -4.2, dz: 3.4, facing: 0.8 };

const SNOW = '#f2f5fb', SNOW_SHADE = '#dde4f1', WOOD = '#b0703c', RUNNER = '#c0395a', NUT = '#9a5a2b', NUT_CAP = '#6d4422';

function part(geo: THREE.BufferGeometry, color: string, at: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(at);
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.dispose();
  return g;
}
const m4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

/** Where the drifts lie (x, z, radius, height), deterministic: off the paths, the stream, the maze, what stands and `clear`. */
export function placeDrifts(clear: readonly { x: number; z: number; r: number }[] = []): [number, number, number, number][] {
  const rnd = mulberry32(53), out: [number, number, number, number][] = [];
  for (const z0 of Object.values(ZONES)) {
    let got = 0;
    for (let tries = 0; got < DRIFT.perZone && tries < 40; tries++) {
      const a = rnd() * Math.PI * 2, d = DRIFT.at[0] + rnd() * (DRIFT.at[1] - DRIFT.at[0]), r = 0.9 + rnd() * 0.7, h = 0.25 + rnd() * 0.2;
      const x = z0.x + Math.cos(a) * d, z = z0.z + Math.sin(a) * d;
      if (pathDist(x, z) < DRIFT.path + r || streamDist(x, z) < DRIFT.stream + r || inMaze(x, z, 2)) continue;
      if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + DRIFT.stands)) continue;
      if (clear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r)) continue;
      out.push([x, z, r, h]); got++;
    }
  }
  return out;
}

export interface WinterPackPlaces {
  groundY(x: number, z: number): number;
  /** The middle of the central glade (the sled). */
  center: Place;
  /** Round places no drift may lie on (the residents, the tasks' grounds, the finds). */
  clear: readonly { x: number; z: number; r: number }[];
  /** Where Shustrik's heap of nuts lies once his request of the winter is done; null - not done yet. */
  nuts: Place | null;
}

/** The winter's things of the forest as one mesh. */
export function buildWinterPack(scene: THREE.Scene, p: WinterPackPlaces): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, r, h] of placeDrifts(p.clear)) {
    parts.push(part(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), SNOW, m4(x, p.groundY(x, z) - 0.05, z, x * 0.7, r, h, r * 0.8)));
    parts.push(part(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), SNOW_SHADE, m4(x + r * 0.7, p.groundY(x + r * 0.7, z) - 0.05, z + r * 0.3, z, r * 0.55, h * 0.7, r * 0.45)));
  }
  // the sled: two red runners curled at the front, a wooden seat on four posts
  {
    const x = p.center.x + SLED_AT.dx, z = p.center.z + SLED_AT.dz, facing = SLED_AT.facing, y = p.groundY(x, z);
    const fx = Math.sin(facing), fz = Math.cos(facing), sx = Math.cos(facing), sz = -Math.sin(facing);
    for (const s of [-1, 1]) {
      parts.push(part(new THREE.BoxGeometry(0.05, 0.05, 1.1), RUNNER, m4(x + sx * s * 0.25, y + 0.04, z + sz * s * 0.25, facing)));
      parts.push(part(new THREE.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), RUNNER, m4(x + sx * s * 0.25 + fx * 0.55, y + 0.14, z + sz * s * 0.25 + fz * 0.55, facing + Math.PI / 2)));
      for (const k of [-0.35, 0.35]) parts.push(part(new THREE.BoxGeometry(0.04, 0.16, 0.04), RUNNER, m4(x + sx * s * 0.25 + fx * k, y + 0.12, z + sz * s * 0.25 + fz * k, facing)));
    }
    parts.push(part(new THREE.BoxGeometry(0.62, 0.05, 0.95), WOOD, m4(x, y + 0.22, z, facing)));
  }
  // Shustrik's winter store: a heap of nuts on the snow by his tree
  if (p.nuts) {
    const rnd = mulberry32(71), y = p.groundY(p.nuts.x, p.nuts.z);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, d = i < 6 ? 0.18 + rnd() * 0.1 : 0.06, x = p.nuts.x + Math.cos(a) * d, z = p.nuts.z + Math.sin(a) * d, h = y + (i < 6 ? 0.06 : 0.17);
      parts.push(part(new THREE.SphereGeometry(0.07, 7, 5), NUT, m4(x, h, z, a, 1, 1.15, 1)));
      parts.push(part(new THREE.SphereGeometry(0.06, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), NUT_CAP, m4(x, h + 0.04, z, a)));
    }
  }
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  const material = mat.own('cloth', '#ffffff');
  (material as THREE.MeshStandardMaterial).vertexColors = true;
  material.userData.noSnow = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'winter-pack';
  mesh.userData.noSnow = true;
  mesh.receiveShadow = true;     // casts none: a shadow would be a draw call more in the sun's pass
  scene.add(mesh);
  return mesh;
}
