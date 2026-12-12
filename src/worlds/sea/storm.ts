/**
 * The autumn of the sea, "after the storm" (WORLD-31, docs/worlds/seasons.md «Після шторму»): Kleshnya's kitchen things
 * scattered among shells and pebbles, and the storm's litter over the floor. The request: she finds the things lying
 * before her (a search, not a skill); each flies onto its place in rows of five, where the places still empty are seen -
 * «було 12, знайшла 5 - скільки ще?» («Віднімання», to level 5), answered by the bubbles with numbers
 * (./number-bubbles.ts). All of one's own simple shapes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import { example } from '../../game/tasks/sub';
import { numberChoices, type Hint } from '../../game/tasks/types';
import type { Key } from '../../ui/strings';
import { noZero, type AskedThings, type BubblesSpec } from './number-bubbles';

/** The request takes away within 20: no numbers to 100 (levels 6-8 of the skill). */
export const STORM_TOP = 5;

export interface StormSpec extends BubblesSpec {
  /** How many things he had, and how many lie here to be found. */
  readonly total: number;
  readonly lost: number;
}

/** "had - found": three to six things to find, the numbers within the level of taking away. */
export function stormNumbers(level: number, rng: Rng): [number, number] {
  if (level <= 1) return [randInt(4, 5, rng), 3];
  if (level === 2) { const total = randInt(6, 8, rng); return [total, randInt(3, Math.min(5, total - 1), rng)]; }
  if (level === 3) { const total = randInt(8, 10, rng); return [total, randInt(3, Math.min(6, total - 2), rng)]; }
  if (level === 4) { const total = randInt(14, 18, rng); return [total, randInt(3, Math.min(6, total - 10), rng)]; }   // no crossing the ten
  const total = randInt(12, 14, rng);
  return [total, randInt(total - 9, 6, rng)];                                                                          // across the ten
}

export function generateStorm(level: number, rng: Rng): StormSpec {
  const l = Math.min(STORM_TOP, Math.max(1, level));
  const [total, lost] = stormNumbers(l, rng), s = example(l, total, lost, rng), answer = total - lost;
  return {
    kind: 'storm', prompt: 'sea_autumn_more' as Key, hint: s.hint as Hint | null,
    options: noZero(numberChoices(rng, answer, 20)), answer, total, lost,
  };
}

/** A part in one colour (vertex colours), for one material. */
export function part(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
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

const STEEL = '#9fb4c8', COPPER = '#e07a4a', RED = '#d8485a', TEAL = '#2f9e93', WOOD = '#a5673f';

/** The crab's kitchen things, each about 0.4 m, standing on y = 0: a pot, a cup, a ladle, a pan, a kettle, a spoon. */
export const CRAB_THINGS: readonly (() => THREE.BufferGeometry)[] = [
  () => merged([                                                                    // pot
    part(new THREE.CylinderGeometry(0.17, 0.14, 0.2, 10).translate(0, 0.1, 0), RED),
    part(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 10).translate(0, 0.22, 0), STEEL),
    part(new THREE.SphereGeometry(0.035, 6, 4).translate(0, 0.27, 0), WOOD),
    part(new THREE.BoxGeometry(0.46, 0.035, 0.05).translate(0, 0.17, 0), STEEL),
  ]),
  () => merged([                                                                    // cup
    part(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 10).translate(0, 0.11, 0), TEAL),
    part(new THREE.TorusGeometry(0.065, 0.022, 5, 10).translate(0.155, 0.11, 0), TEAL),
    part(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10).translate(0, 0.225, 0), '#6a4226'),
  ]),
  () => merged([                                                                    // ladle
    part(new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(-0.1, 0.12, 0), COPPER),
    part(new THREE.BoxGeometry(0.05, 0.36, 0.04).rotateZ(-0.7).translate(0.11, 0.25, 0), COPPER),
  ]),
  () => merged([                                                                    // pan
    part(new THREE.CylinderGeometry(0.18, 0.14, 0.07, 12).translate(-0.06, 0.04, 0), '#4f5d73'),
    part(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 12).translate(-0.06, 0.08, 0), STEEL),
    part(new THREE.BoxGeometry(0.24, 0.035, 0.06).translate(0.22, 0.06, 0), WOOD),
  ]),
  () => merged([                                                                    // kettle
    part(new THREE.SphereGeometry(0.15, 10, 7).scale(1, 0.85, 1).translate(0, 0.13, 0), STEEL),
    part(new THREE.CylinderGeometry(0.022, 0.04, 0.18, 6).rotateZ(-0.8).translate(0.17, 0.18, 0), STEEL),
    part(new THREE.TorusGeometry(0.1, 0.02, 5, 10, Math.PI).translate(0, 0.23, 0), RED),
  ]),
  () => merged([                                                                    // spoon
    part(new THREE.SphereGeometry(0.1, 10, 6).scale(1, 0.35, 0.75).translate(-0.12, 0.05, 0), '#c98b52'),
    part(new THREE.BoxGeometry(0.3, 0.035, 0.05).translate(0.11, 0.05, 0), WOOD),
  ]),
];

/** What the storm brought that is not his: shells and pebbles of pale colours. */
export const LITTER: readonly (() => THREE.BufferGeometry)[] = [
  () => merged([part(new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 0.85), '#efc3b4'), part(new THREE.SphereGeometry(0.04, 6, 4).translate(0, 0.02, -0.13), '#d99a92')]),
  () => merged([part(new THREE.ConeGeometry(0.09, 0.3, 8).rotateZ(Math.PI / 2).translate(0, 0.08, 0), '#d9c5e8')]),
  () => merged([part(new THREE.IcosahedronGeometry(0.13, 0).scale(1.2, 0.6, 1).translate(0, 0.06, 0), '#a9a69c')]),
];

const SLOT = 0.48, SLOT_ROW = 0.36;   // m between two places of a row, between two rows
const SLOTS_Z = 0.35;                 // m: the nearest row of places, beyond the middle
const FIND_GAP = 0.8;                 // m between two things of a row on the floor
const FIND_ROW = 0.8;                 // m between two rows of them
const FIND_R = 0.36;                  // m: a thing, for a finger
const BIG = 1.7;                      // a thing of the request, to be seen by a child on a phone
const FLY = 0.6;                      // s of game time a found thing flies to its place

/** The places of `n` things, rows of five from her left (+x), the first row the farthest. */
export function slotPlaces(n: number): THREE.Vector3[] {
  const rows = Math.ceil(n / 5);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 5);
    return new THREE.Vector3((2 - (i % 5)) * SLOT, 0.55 + (rows - 1 - row) * 0.04, SLOTS_Z + (rows - 1 - row) * SLOT_ROW);
  });
}

/** Where the things and the litter lie: three in a row, the nearest row toward her; which spot is whose by the numbers. */
export function findPlaces(lost: number, total: number): { at: THREE.Vector3; wanted: boolean }[] {
  const litter = 9 - lost;
  // the litter stands at every other spot, so a row is not all his or all litter; a different start for other numbers
  const order = Array.from({ length: 9 }, (_, i) => (i * 4 + total) % 9);
  const isLitter = new Set(order.slice(0, litter));
  return Array.from({ length: 9 }, (_, i) => ({
    at: new THREE.Vector3((1 - (i % 3)) * FIND_GAP, 0.06, -1.65 + Math.floor(i / 3) * FIND_ROW),
    wanted: !isLitter.has(i),
  }));
}

/** The sum of the request on a white card, wide enough for two-digit numbers too. */
function sumTexture(text: string): THREE.Texture | null {
  return labelTexture(384, 112, canvasFont(700, 64), text, (x) => {
    x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(4, 4, 376, 104, 40); x.fill();
    x.fillStyle = '#3a2470'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 192, 60);
  });
}

/** The floor of the request: the litter and his things, and the places they fly to. */
export function stormThings(spec: StormSpec): AskedThings {
  const object = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
  material.userData.noSnow = true;
  const spots = findPlaces(spec.lost, spec.total), slots = slotPlaces(spec.total);
  const geos: THREE.BufferGeometry[] = [];
  let kind = 0;
  const meshes = spots.map((s, i) => {
    const geo = s.wanted ? CRAB_THINGS[kind++ % CRAB_THINGS.length]() : LITTER[i % LITTER.length]();
    geos.push(geo);
    const m = new THREE.Mesh(geo, material);
    m.position.copy(s.at);
    m.rotation.y = ((i * 7) % 5 - 2) * 0.25;
    m.castShadow = false;
    m.scale.setScalar(BIG);
    object.add(m);
    return m;
  });
  // the places: a pale ring under each, the found ones filled
  const ringGeo = new THREE.TorusGeometry(0.2, 0.022, 5, 24).rotateX(Math.PI / 2);
  const ringMats = slots.map(() => new THREE.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0.8 }));
  const rings = slots.map((p, i) => { const r = new THREE.Mesh(ringGeo, ringMats[i]); r.position.copy(p).setY(p.y - 0.02); object.add(r); return r; });
  const tex = sumTexture(`${spec.total} − ${spec.lost} = ?`);
  const sign = tex ? new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#d4d4d4', depthTest: false, toneMapped: false, fog: false })) : null;
  if (sign) {
    sign.scale.set(1.6, 0.47, 1); sign.renderOrder = 2; sign.visible = false;
    sign.position.set(0, 0.55, -0.35);
    object.add(sign);
  }
  const taken = new Set<number>(), flights = new Map<number, { to: THREE.Vector3; t: number }>(), marked = new Set<number>();
  let lit: number | null = null, pulsed: number | null = null, rocked: { i: number; t: number } | null = null;
  const done = () => spots.every((s, i) => !s.wanted || taken.has(i));
  // counted: the places still empty, after those filled
  const empty = () => slots.slice(taken.size);
  return {
    object,
    get at() { return empty(); },
    extent: { side: Math.max(FIND_GAP + FIND_R, 2 * SLOT + 0.2), depth: slots[0].z + 0.2 },
    light: (i) => { lit = i; },
    mark: (i) => { if (marked.has(i)) marked.delete(i); else marked.add(i); },
    update: (t) => {
      for (const [i, f] of flights) {
        if (f.t < 0) f.t = t;
        const k = Math.min(1, (t - f.t) / FLY);
        meshes[i].position.lerpVectors(spots[i].at, f.to, k).y += Math.sin(k * Math.PI) * 0.5;
        meshes[i].scale.setScalar(BIG * (1 - 0.3 * k));
        if (k >= 1) flights.delete(i);
      }
      if (rocked) {
        if (rocked.t < 0) rocked.t = t;
        const k = t - rocked.t;
        meshes[rocked.i].rotation.z = k < 0.5 ? Math.sin(k * 30) * 0.3 * (1 - k / 0.5) : 0;
        if (k >= 0.5) rocked = null;
      }
      meshes.forEach((m, i) => { if (!taken.has(i)) m.scale.setScalar(BIG * (i === pulsed ? 1 + 0.2 * (0.5 + 0.5 * Math.sin(t * 6)) : 1)); });
      rings.forEach((r, i) => {
        const e = i - taken.size;
        const on = e >= 0 && (e === lit || marked.has(e));
        ringMats[i].color.set(on ? '#ffd23e' : '#f4fbff');
        r.scale.setScalar(on ? 1.35 : 1);
      });
      // the question is asked: the litter is put away, the sum shown
      if (done()) {
        meshes.forEach((m, i) => { if (!spots[i].wanted) m.visible = false; });
        if (sign) sign.visible = true;
      }
    },
    dispose: () => {
      for (const g of [...geos, ringGeo]) g.dispose();
      for (const m of [material, ...ringMats]) m.dispose();
      sign?.material.dispose();
      tex?.dispose();
    },
    search: {
      at: spots.map((s) => s.at),
      r: FIND_R,
      wanted: (i) => spots[i].wanted,
      taken: (i) => taken.has(i),
      take: (i) => { flights.set(i, { to: slots[taken.size].clone(), t: -1 }); taken.add(i); },
      rock: (i) => { rocked = { i, t: -1 }; },
      pulse: (i) => { pulsed = i; },
      done,
    },
  };
}

const stormMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  m.userData.noSnow = true;
  return m;
};

/** `geos` laid as one mesh on the floor (a draw call); `dispose` takes it away. */
function laid(scene: THREE.Scene, geos: THREE.BufferGeometry[], name: string) {
  const geometry = mergeGeometries(geos)!, material = stormMaterial();
  for (const g of geos) g.dispose();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name; mesh.castShadow = false; mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, dispose: () => { scene.remove(mesh); geometry.dispose(); material.dispose(); } };
}

const LITTERED = 340;        // pieces the storm left over the floor
const SPIRAL = 2.39996;      // rad: the golden angle - spread evenly, never one on another

/**
 * The litter of the storm over the floor within `radius` of its middle: shells and pebbles, one thing of the kitchen in
 * twelve, none where `bare` says nothing lies. Deterministic.
 */
export function buildStormLitter(scene: THREE.Scene, radius: number, groundY: (x: number, z: number) => number, bare: (x: number, z: number) => boolean) {
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; geos.length < LITTERED && i < LITTERED * 6; i++) {
    const r = radius * Math.sqrt((i + 0.5) / (LITTERED * 2)), a = i * SPIRAL;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (bare(x, z)) continue;
    const n = geos.length, g = n % 12 === 5 ? CRAB_THINGS[(n / 12 | 0) % CRAB_THINGS.length]() : LITTER[n % LITTER.length]();
    // lying as the water left them: turned and leaning
    g.scale(1.4, 1.4, 1.4).rotateZ(((n * 5) % 7 - 3) * 0.14).rotateY(n * 1.7).translate(x, groundY(x, z) - 0.01, z);
    geos.push(g);
  }
  return laid(scene, geos, 'sea-autumn-litter');
}

const LEAF_COLOURS = ['#f2b01e', '#e8721c', '#c94a22', '#d99a2b'] as const;

/** A leaf of the kelp torn off by the storm: a flat pointed blade with its stalk, about 0.5 m. */
function leafGeometry(): THREE.BufferGeometry {
  return merged([
    part(new THREE.OctahedronGeometry(1, 0).scale(0.24, 0.03, 0.11), '#ffffff'),
    part(new THREE.BoxGeometry(0.16, 0.025, 0.025).translate(-0.3, 0, 0), '#b08a50'),
  ]);
}

/**
 * The leaves the storm has torn off: some still drifting down about `spots`, the rest lying there - one mesh of
 * instances; `update` sways the drifting ones. The sign of the autumn seen at once.
 */
export function buildStormLeaves(scene: THREE.Scene, spots: readonly { x: number; z: number; r: number; n: number }[], groundY: (x: number, z: number) => number, clear: (x: number, z: number) => boolean) {
  const all = spots.flatMap((s) => Array.from({ length: s.n }, (_, i) => {
    const a = i * SPIRAL, r = s.r * Math.sqrt((i + 0.5) / s.n), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
    // every other one still drifts, at a height of its own
    return { x, z, floor: groundY(x, z), up: i % 2 ? 0 : 0.5 + ((i * 7) % 11) * 0.18, size: 0.9 + ((i * 5) % 7) * 0.12, turn: i * 1.3 };
  }));
  const leaves = all.filter((l) => !clear(l.x, l.z));
  const geometry = leafGeometry(), material = stormMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, leaves.length);
  mesh.name = 'sea-autumn-leaves'; mesh.castShadow = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), size = new THREE.Vector3();
  const update = (t: number) => {
    leaves.forEach((l, i) => {
      const sway = l.up ? Math.sin(t * 0.8 + i) : 0;
      p.set(l.x + sway * 0.25, l.floor + (l.up ? l.up + Math.sin(t * 0.55 + i * 2.1) * 0.22 : 0.05), l.z);
      e.set(l.up ? 0.9 + sway * 0.5 : 0, l.turn + sway * 0.6, l.up ? sway * 0.4 : 0);
      mesh.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), size.setScalar(l.size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const colour = new THREE.Color();
  leaves.forEach((_, i) => mesh.setColorAt(i, colour.set(LEAF_COLOURS[i % LEAF_COLOURS.length])));
  update(0);
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 1;
  scene.add(mesh);
  const dispose = () => { scene.remove(mesh); geometry.dispose(); material.dispose(); mesh.dispose(); };
  return { mesh, update, dispose };
}

/** His things set in order by him, once she has found them: a row before `at`, across the direction it faces. */
export function buildCrabShelf(scene: THREE.Scene, at: { x: number; z: number; facing: number }, groundY: (x: number, z: number) => number) {
  const sx = Math.cos(at.facing), sz = -Math.sin(at.facing);
  return laid(scene, CRAB_THINGS.map((thing, i) => {
    const off = (i - (CRAB_THINGS.length - 1) / 2) * 0.75, x = at.x + sx * off, z = at.z + sz * off;
    return thing().scale(1.6, 1.6, 1.6).rotateY(at.facing).translate(x, groundY(x, z), z);
  }), 'sea-autumn-made');
}
