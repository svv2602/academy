/**
 * The things of the winter of the kingdom (WORLD-31 step 1, docs/worlds/seasons.md «Бюджет»: the things of a season in one
 * pack a place): drifts of snow by the trees and the path, a sled by the spawn meadow, and the fox's snowman once it is
 * made (its sticker in the save) - one geometry of vertex colours under one material: one draw call, built once on the
 * entry into the winter. Its colours are its own: no snow of the shader on it (src/game/snow.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from '../../core/style';
import { QUESTS } from './quests';

/** m from the fox to the balls of her snowman (they lie before her; the snowman grows between them and her). */
export const SNOWMAN_AT = 4.6;
/**
 * The ground of the snowman's task before the fox: its middle (m before her) and its radius - the balls in two rows and
 * the snowman's foot. In the winter nothing of chance grows there (./scenery.ts): a bush in snow stood in a ball once
 * (the walkthrough's pictures, 2026-12-11).
 */
const SNOWMAN_GROUND = { at: 4.2, r: 2.6 };
const fox = QUESTS.find((q) => q.id === 'fox')!;
/** Whether (x, z) is clear of the ground of the snowman's task. */
export function clearOfSnowman(x: number, z: number): boolean {
  const cx = fox.x + Math.sin(fox.heading) * SNOWMAN_GROUND.at, cz = fox.z + Math.cos(fox.heading) * SNOWMAN_GROUND.at;
  return Math.hypot(x - cx, z - cz) >= SNOWMAN_GROUND.r;
}

export interface WinterPackPlaces {
  groundY(x: number, z: number): number;
  /** Where the made snowman stands, and the way he looks; null - not made yet. */
  snowman: { x: number; z: number; facing: number } | null;
}

/** The drifts of snow: by the spawn meadow, the path and the trees (x, z, radius, height). */
export const DRIFTS: readonly (readonly [number, number, number, number])[] = [
  [-5, 18, 1.3, 0.35], [5.5, 9, 1.1, 0.3], [-9, 2, 1.6, 0.4], [9, -2, 1.2, 0.3], [-4, -20, 1.4, 0.35], [6, -30, 1.5, 0.4],
];
/** The sled by the spawn meadow. */
export const SLED = { x: -3.2, z: 11.6, facing: 0.6 };

const SNOW = '#f4f7fc', WOOD = '#b0703c', RUNNER = '#c0395a', COAL = '#2b2b33', CARROT = '#ff8a2a', HAT = '#3d6fd6';

function part(geo: THREE.BufferGeometry, color: string, at: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(at);
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.dispose();
  return g;
}
const m4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(sx, sy, sz));

/** The parts of a snowman of three balls at x, z on the ground y, looking `facing`. */
function snowmanParts(x: number, y: number, z: number, facing: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rs = [0.5, 0.38, 0.28];
  let h = y + rs[0] * 0.85;
  const fx = Math.sin(facing), fz = Math.cos(facing), sx = Math.cos(facing), sz = -Math.sin(facing);
  rs.forEach((r, i) => {
    out.push(part(new THREE.IcosahedronGeometry(r, 2), SNOW, m4(x, h, z)));
    if (i === 1) for (const k of [-0.12, 0, 0.12]) out.push(part(new THREE.SphereGeometry(0.04, 6, 4), COAL, m4(x + fx * r * 0.95, h + k, z + fz * r * 0.95)));
    if (i === 2) {
      for (const s of [-1, 1]) out.push(part(new THREE.SphereGeometry(0.045, 6, 4), COAL, m4(x + fx * r * 0.88 + sx * s * 0.1, h + 0.07, z + fz * r * 0.88 + sz * s * 0.1)));
      const nose = new THREE.ConeGeometry(0.05, 0.26, 6); nose.rotateX(Math.PI / 2);
      out.push(part(nose, CARROT, m4(x + fx * (r + 0.1), h - 0.01, z + fz * (r + 0.1), facing)));
      out.push(part(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 10), HAT, m4(x, h + r * 0.95 + 0.1, z)));
      out.push(part(new THREE.CylinderGeometry(0.28, 0.28, 0.035, 12), HAT, m4(x, h + r * 0.9, z)));
    }
    if (i < rs.length - 1) h += (r + rs[i + 1]) * 0.78;
  });
  return out;
}

/** The winter's things of the kingdom as one mesh. */
export function buildWinterPack(scene: THREE.Scene, p: WinterPackPlaces): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, r, h] of DRIFTS) parts.push(part(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), SNOW, m4(x, p.groundY(x, z) - 0.05, z, x * 0.7, r, h, r * 0.8)));
  // the sled: two red runners curled at the front, a wooden seat on three slats
  {
    const { x, z, facing } = SLED, y = p.groundY(x, z);
    const fx = Math.sin(facing), fz = Math.cos(facing), sx = Math.cos(facing), sz = -Math.sin(facing);
    for (const s of [-1, 1]) {
      parts.push(part(new THREE.BoxGeometry(0.05, 0.05, 1.1), RUNNER, m4(x + sx * s * 0.25, y + 0.04, z + sz * s * 0.25, facing)));
      parts.push(part(new THREE.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), RUNNER, m4(x + sx * s * 0.25 + fx * 0.55, y + 0.14, z + sz * s * 0.25 + fz * 0.55, facing + Math.PI / 2, 1, 1, 1)));
      for (const k of [-0.35, 0.35]) parts.push(part(new THREE.BoxGeometry(0.04, 0.16, 0.04), RUNNER, m4(x + sx * s * 0.25 + fx * k, y + 0.12, z + sz * s * 0.25 + fz * k, facing)));
    }
    parts.push(part(new THREE.BoxGeometry(0.62, 0.05, 0.95), WOOD, m4(x, y + 0.22, z, facing)));
  }
  if (p.snowman) parts.push(...snowmanParts(p.snowman.x, p.groundY(p.snowman.x, p.snowman.z), p.snowman.z, p.snowman.facing));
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
