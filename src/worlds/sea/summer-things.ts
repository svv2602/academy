/**
 * The summer details of the sea (the customer's «добавляем летние детали» of 2026-12-12): the sea's own look, made to be
 * read as a summer at a glance - bright starfish and shells half sunk in the sand about the way in, the zones and the
 * ways, and schools of yellow striped butterfly fish. Our own simple shapes, one instanced mesh each. The light of the
 * summer (warmer rays, stronger caustics) is given to ./sea-light.ts and ./magic.ts by ./index.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/util';
import { DOLPHIN_KEEP, inDolphinWay } from './dolphin';
import { COLLECT, DAILY_PLACES } from './collect';
import { bare } from './floor';
import { EASEL, PATHS, SCHOOL, SPAWN, ZONES, nearTreeArch, type Place } from './layout';
import { busyPlaces } from './wayside';

/** The light from above in the summer: golden, and its rays this much brighter; the caustics on the sand this much stronger. */
export const SUMMER_RAY_COLOUR = '#ffd45a';
export const SUMMER_RAY_GAIN = 1.5;
export const SUMMER_CAUSTICS = 1.5;

function part(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g.clone();
  p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.dispose();
  return p;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  return g;
}

const starfish = (r: number, x: number, z: number, turn: number, color: string) => [0, 1, 2, 3, 4].map((i) =>
  part(new THREE.ConeGeometry(r * 0.3, r, 4, 1, true).rotateZ(-Math.PI / 2).translate(r / 2, 0, 0).scale(1, 0.4, 1)
    .rotateY((i / 5) * Math.PI * 2 + turn).translate(x, r * 0.08, z), color));

/** What the summer leaves on the sand in one place, about 1 m across: two starfish, a scallop and a spiral shell. */
export function beachGeometry(): THREE.BufferGeometry {
  return merged([
    ...starfish(0.34, 0, 0, 0.3, '#ff5a36'),
    ...starfish(0.19, 0.42, 0.3, 1.1, '#ffc21a'),
    // the scallop: a fan of ribs, rose and white in turn
    ...[0, 1, 2, 3, 4, 5].map((i) => part(new THREE.ConeGeometry(0.075, 0.34, 4, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.17)
      .scale(1, 0.35, 1).rotateY(-0.75 + i * 0.3).translate(-0.46, 0.04, 0.02), i % 2 ? '#fff4ee' : '#ff86b0')),
    part(new THREE.ConeGeometry(0.11, 0.34, 7).rotateZ(Math.PI / 2 - 0.25).translate(0.12, 0.09, -0.44), '#b98cff'),
  ]);
}

export interface Beach { x: number; z: number; s: number; rot: number }

/** m of clear sand kept round what she looks for or plays with, so nothing of the summer is taken for it. */
export const CLEAR = { find: 2.5, thing: 4, school: 4, easel: 2.5, friend: 3 } as const;

/** Where they lie, the same every time: about the way in, about the zones, in little groups along the ways. */
export function beachPlaces(keep: readonly (Place & { r: number })[] = [], seed = 53): Beach[] {
  const rnd = mulberry32(seed), out: Beach[] = [];
  const taken: (Place & { r: number })[] = [
    ...[...COLLECT.items, ...DAILY_PLACES].map((p) => ({ x: p.x, z: p.z, r: CLEAR.find })),
    ...busyPlaces().map((p) => ({ x: p.x, z: p.z, r: CLEAR.thing })),
    { ...SCHOOL, r: CLEAR.school }, { ...EASEL, r: CLEAR.easel }, ...keep,
  ];
  const put = (x: number, z: number) => {
    if (bare(x, z) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 1.8) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r)) return;
    out.push({ x, z, s: 1.35 + rnd() * 0.6, rot: rnd() * 6.28 });
  };
  const patch = (p: Place, n: number, r0: number, r1: number) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0);
      put(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
    }
  };
  patch(SPAWN, 36, 2, 11);
  for (const zone of [ZONES.reef, ZONES.trench, ZONES.grotto, ZONES.ship, ZONES.garden]) patch(zone, 16, 3, 10);
  for (const line of PATHS) {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k], len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 5; d < len; d += 11) {
        const off = (rnd() < 0.5 ? -1 : 1) * (2.2 + rnd() * 1.2);
        put(a.x + ((b.x - a.x) * d) / len - ((b.z - a.z) / len) * off, a.z + ((b.z - a.z) * d) / len + ((b.x - a.x) / len) * off);
      }
    }
  }
  // the dolphin's way (./dolphin.ts) stays open water: left out after the placing, the rest stays where it was
  return out.filter((b) => !inDolphinWay(b.x, b.z, DOLPHIN_KEEP) && !nearTreeArch(b.x, b.z));   // nor in the Great Tree's arch (./hub-way.ts)
}

/** The starfish and the shells in the scene, one instanced mesh, half sunk in the sand; no collider, no shadow. */
export function buildBeach(scene: THREE.Scene, places: readonly Beach[], groundY: (x: number, z: number) => number) {
  const geometry = beachGeometry();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true });
  material.userData.noSnow = true;
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, places.length));
  mesh.count = places.length; mesh.name = 'sea-summer-beach'; mesh.castShadow = false; mesh.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  places.forEach((t, i) => mesh.setMatrixAt(i, m4.compose(p.set(t.x, groundY(t.x, t.z) - 0.02, t.z), q.setFromAxisAngle(up, t.rot), s.setScalar(t.s))));
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return { mesh, dispose: () => { scene.remove(mesh); geometry.dispose(); material.dispose(); mesh.dispose(); } };
}

/** A butterfly fish about 0.45 m long, head toward +x: a tall flat yellow body with two dark stripes. */
export function butterflyGeometry(): THREE.BufferGeometry {
  // the body's rings stand across its length, so a ring is a stripe: a tone a ring, from the head to the tail
  const body = part(new THREE.SphereGeometry(0.15, 6, 8).rotateZ(-Math.PI / 2), '#ffd814');
  const p = body.getAttribute('position'), colour = body.getAttribute('color'), c = new THREE.Color();
  const BANDS: Record<number, string> = { 2: '#2b2340', 4: '#ffffff', 5: '#2b2340' };
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const ring = Math.min(7, Math.floor((Math.acos(Math.max(-1, Math.min(1, x / 0.15))) / Math.PI) * 8));
    const tone = BANDS[ring];
    if (tone) for (let k = i; k < i + 3; k++) { c.set(tone); colour.setXYZ(k, c.r, c.g, c.b); }
  }
  const parts = [
    body.scale(1.1, 1.15, 0.35),
    part(new THREE.ConeGeometry(0.1, 0.14, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.25).translate(-0.21, 0, 0), '#ff9a1f'),
    part(new THREE.ConeGeometry(0.035, 0.11, 5, 1, true).rotateZ(-Math.PI / 2).translate(0.2, -0.02, 0), '#fff3d6'),
    part(new THREE.ConeGeometry(0.07, 0.12, 4, 1, true).scale(1, 1, 0.25).translate(-0.03, 0.2, 0), '#ff9a1f'),
  ];
  for (const side of [-1, 1]) parts.push(part(new THREE.OctahedronGeometry(0.028, 0).translate(0.12, 0.035, side * 0.05), '#1a1428'));
  return merged(parts);
}
