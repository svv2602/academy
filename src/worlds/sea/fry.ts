/**
 * The fry of the spring of the sea (WORLD-31, docs/worlds/seasons.md «Мальки»): little fish of one's own make (simple
 * shapes, one geometry for a school). Two uses: the schools that swim about the sea in the spring, and the request of
 * Bulk - how many fry in his two schools («Лічба», to level 5), answered by the bubbles with numbers
 * (./number-bubbles.ts). The schools of the request stand in rows of five, so they can be counted; above ten one school
 * is a full ten.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng';
import { generate as generateCount } from '../../game/tasks/count';
import { numberChoices, type Hint } from '../../game/tasks/types';
import type { Key } from '../../ui/strings';
import type { AskedThings, BubblesSpec } from './number-bubbles';

/** The colours of the schools: the body and the fins, after the sticker of the request. */
const SCHOOLS = [{ body: '#ff6fae', fin: '#ffb23e' }, { body: '#a45ee0', fin: '#ffb23e' }] as const;
/** The request counts to 20 at most: no numbers to 100 (levels 6-8 of the skill). */
export const FRY_TOP = 5;

/** A part of a fish in one colour (vertex colours), for one material. */
function part(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g.clone();
  p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.dispose();
  return p;
}

/** A fry about 0.34 m long, head toward +x, its flanks toward ±z. */
export function fryGeometry(school: number): THREE.BufferGeometry {
  const { body, fin } = SCHOOLS[school % SCHOOLS.length];
  const parts = [
    part(new THREE.SphereGeometry(0.11, 10, 7).scale(1.15, 0.95, 0.7), body),
    part(new THREE.ConeGeometry(0.085, 0.12, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.3).translate(-0.17, 0, 0), fin),
    part(new THREE.ConeGeometry(0.05, 0.08, 4).scale(1, 1, 0.3).translate(-0.01, 0.12, 0), fin),
  ];
  for (const side of [-1, 1]) {
    parts.push(part(new THREE.SphereGeometry(0.036, 7, 5).translate(0.065, 0.025, side * 0.065), '#e8e4ee'));
    parts.push(part(new THREE.SphereGeometry(0.02, 6, 4).translate(0.075, 0.025, side * 0.093), '#3b2340'));
  }
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  return g;
}

export const fryMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  m.userData.noSnow = true;
  return m;
};

/** The numbers of the request: how many fry, in how big schools, and the numbers to choose from. */
export interface FrySpec extends BubblesSpec { readonly schools: readonly number[] }

/** A zero among the choices gives way to the next number over the largest: there are fry to count. */
const noZero = (choices: number[]) => (choices[0] === 0 ? [...choices.slice(1), choices[choices.length - 1] + 1] : choices);

/** The description of the panel's "how many" of `level` (no higher than `FRY_TOP`), its choices cut to four. */
export function generateFry(level: number, rng: Rng): FrySpec {
  const s = generateCount(Math.min(FRY_TOP, Math.max(1, level)), rng), n = s.body.answer;
  // the ten buttons of the card cut to four near the answer; never a zero: there are fry to count
  const options = s.body.options.length > 4 ? noZero(numberChoices(rng, n, 10)) : s.body.options;
  // two schools: halves to ten; above, a full ten and the rest
  const schools = n > 10 ? [10, n - 10] : [Math.ceil(n / 2), Math.floor(n / 2)];
  return { kind: 'fry', prompt: s.prompt as Key, hint: s.hint as Hint | null, options, answer: n, schools, countedFrom: n > 10 ? 10 : 0 };
}

const COL = 0.55, ROW = 0.5;        // m between two fry of a row, between two rows
const BETWEEN = 0.3;                // m more between the last row of the first school and the first of the second
const SIZE = 1.55;                  // a fry of the request, to be seen beside the bubbles
const HIGH = 1.1;                   // m over the floor
const TILT = 0.6;                   // rad: the flank turned up to the camera over the task

/**
 * Where the fry of the schools stand, in the frame of the place: rows of five, the first school farther from her, the
 * second nearer - one over the other, so the task is narrow enough for a phone held upright too.
 */
export function fryPlaces(schools: readonly number[]): { at: THREE.Vector3; school: number }[] {
  const rows = schools.map((n) => Math.ceil(n / 5));
  const deep = (rows.reduce((a, r) => a + r, 0) - 1) * ROW + BETWEEN;
  let above = 0;
  return schools.flatMap((n, s) => {
    const first = above;
    above += rows[s];
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / 5), inRow = Math.min(5, n - row * 5);
      const x = ((inRow - 1) / 2 - (i % 5)) * COL;
      const z = deep / 2 - (first + row) * ROW - s * BETWEEN;
      return { at: new THREE.Vector3(x, HIGH + z * 0.15, z), school: s };
    });
  });
}

/** The two schools of the request: one mesh of instances a school. */
export function fryThings(schools: readonly number[]): AskedThings {
  const object = new THREE.Group();
  const places = fryPlaces(schools);
  const material = fryMaterial();
  const meshes = schools.map((n, s) => {
    const m = new THREE.InstancedMesh(fryGeometry(s), material, Math.max(1, n));
    m.count = n; m.castShadow = false; m.frustumCulled = false;
    object.add(m);
    return m;
  });
  const marked = new Set<number>();
  let lit: number | null = null;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3();
  const plain = new THREE.Color(1, 1, 1), bright = new THREE.Color(1.7, 1.7, 1.7);
  const place = (t: number) => {
    let first = 0;
    meshes.forEach((m, s) => {
      for (let i = 0; i < schools[s]; i++) {
        const k = first + i, at = places[k].at;
        p.set(at.x, at.y + Math.sin(t * 2.2 + k) * 0.025, at.z);
        // the two schools swim opposite ways, a fry wags a little
        e.set(TILT, (s === 0 ? Math.PI : 0) + Math.sin(t * 4 + k * 1.7) * 0.16, 0, 'XYZ');
        const size = SIZE * (k === lit ? 1.3 : marked.has(k) ? 1.18 : 1);
        m.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), one.setScalar(size)));
        m.setColorAt(i, k === lit || marked.has(k) ? bright : plain);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      first += schools[s];
    });
  };
  place(0);
  return {
    object,
    at: places.map((x) => x.at),
    extent: { side: 2 * COL + 0.3, depth: Math.max(...places.map((x) => Math.abs(x.at.z))) + 0.2 },
    light: (i) => { lit = i; },
    mark: (i) => { if (marked.has(i)) marked.delete(i); else marked.add(i); },
    update: place,
    dispose: () => { for (const m of meshes) { m.geometry.dispose(); m.dispose(); } material.dispose(); },
  };
}

/** A school that swims in a circle: its middle (the height over the floor in `y`), the radius, how many, its fry's size. */
export interface Swim { x: number; y: number; z: number; r: number; n: number; size?: number }

/** What grows on the floor and would stand before the fry of a request. */
const GROWS = /^(reef-|corals-|anemones$|sea-spring-flowers$)/;

/** The corals and the flowers within `r` m of the request's place, taken out of its frame; the call back puts them back. */
export function clearAbout(scene: THREE.Scene, at: { x: number; z: number }, r: number): () => void {
  const taken: { mesh: THREE.InstancedMesh; i: number; was: THREE.Matrix4 }[] = [];
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  scene.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh) || !GROWS.test(o.name)) return;
    for (let i = 0; i < o.count; i++) {
      const was = new THREE.Matrix4();
      o.getMatrixAt(i, was);
      if (Math.hypot(was.elements[12] - at.x, was.elements[14] - at.z) > r) continue;
      taken.push({ mesh: o, i, was });
      o.setMatrixAt(i, none);
      o.instanceMatrix.needsUpdate = true;
    }
  });
  return () => { for (const t of taken) { t.mesh.setMatrixAt(t.i, t.was); t.mesh.instanceMatrix.needsUpdate = true; } };
}

/** The schools of fry of the spring about the sea, one mesh (a draw call); `update` swims them. */
export function buildSwimmingFry(scene: THREE.Scene, swims: readonly Swim[], name: string, groundY: (x: number, z: number) => number) {
  const total = swims.reduce((a, s) => a + s.n, 0);
  const geometry = fryGeometry(0), material = fryMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, total);
  mesh.name = name; mesh.castShadow = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), size = new THREE.Vector3();
  const tints = [new THREE.Color(1, 1, 1), new THREE.Color(0.75, 0.9, 1.4)];
  const floors = swims.map((s) => groundY(s.x, s.z));
  const update = (t: number) => {
    let k = 0;
    swims.forEach((s, j) => {
      for (let i = 0; i < s.n; i++, k++) {
        const a = t * (0.9 / s.r) + (i / s.n) * Math.PI * 1.3, r = s.r * (0.8 + 0.2 * Math.sin(i * 2.4));
        p.set(s.x + Math.cos(a) * r, floors[j] + s.y + Math.sin(i * 1.9 + t * 1.3) * 0.16, s.z + Math.sin(a) * r);
        mesh.setMatrixAt(k, m4.compose(p, q.setFromAxisAngle(up, -a - Math.PI / 2 + Math.sin(t * 5 + i) * 0.12), size.setScalar(s.size ?? 1.15)));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  let k = 0;
  swims.forEach((s, j) => { for (let i = 0; i < s.n; i++) mesh.setColorAt(k++, tints[j % 2]); });
  update(0);
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 1;
  scene.add(mesh);
  const dispose = () => { scene.remove(mesh); geometry.dispose(); material.dispose(); mesh.dispose(); };
  return { mesh, update, dispose };
}
