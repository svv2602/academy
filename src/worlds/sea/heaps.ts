/**
 * The shells of the summer of the sea (WORLD-31, docs/worlds/seasons.md «Мушлі»): Khvylia's two heaps. First the bigger
 * one is shown by a tap on any of its shells («Порівняння», to level 3), then «на скільки більше?» is answered by the
 * bubbles of numbers (./number-bubbles.ts, its search step serving as the first question). The heaps lie in rows of
 * five, column under column, so the shells without a pair are seen: the hint counts exactly those.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng';
import { generate as generateCompare } from '../../game/tasks/compare';
import { generate as generateCount } from '../../game/tasks/count';
import { numberChoices, type Hint } from '../../game/tasks/types';
import type { Key } from '../../ui/strings';
import { noZero, type AskedThings, type BubblesSpec } from './number-bubbles';

/** «Порівняння» of the request goes no higher: the groups stay things to see, not digits. */
export const HEAPS_TOP = 3;
/** The shells of the two heaps: pink pearl and gold. */
const HEAP_COLOURS = ['#ff86c2', '#ffc23e'] as const;

/** A part in one tone (vertex colours), multiplied by the colour of its heap. */
function tone(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g.clone();
  p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.dispose();
  return p;
}

/** A scallop seen from above, about 0.5 m: a round ribbed fan opening toward +z from its hinge. */
export function scallopGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const open = 2.3, ribs = 6;
  for (let i = 0; i < ribs; i++) {
    const from = -open / 2 + (i / ribs) * open, a = from + open / ribs / 2;
    // the flesh between two ribs with its rounded rim, then the rib
    parts.push(tone(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 5, 1, false, from, open / ribs), i % 2 ? '#ffffff' : '#e4e4e4'));
    parts.push(tone(new THREE.SphereGeometry(0.075, 7, 5).scale(1, 0.55, 1).translate(Math.sin(a) * 0.31, 0, Math.cos(a) * 0.31), '#ffffff'));
    parts.push(tone(new THREE.BoxGeometry(0.02, 0.025, 0.3).translate(0, 0.025, 0.15).rotateY(from), '#a8a8a8'));
  }
  parts.push(tone(new THREE.BoxGeometry(0.2, 0.06, 0.08), '#c8c8c8'));
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.translate(0, 0, -0.17);
  g.computeVertexNormals();
  return g;
}

const shellMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.55, flatShading: true });
  m.userData.noSnow = true;
  return m;
};

export interface HeapsSpec extends BubblesSpec { readonly groups: readonly [number, number]; readonly bigger: 0 | 1 }

/** Two heaps of `level` (compare's numbers, the question always «більше») and the difference to choose. */
export function generateHeaps(level: number, rng: Rng): HeapsSpec {
  const groups = generateCompare(Math.min(HEAPS_TOP, Math.max(1, level)), rng).body.groups;
  const bigger: 0 | 1 = groups[0] > groups[1] ? 0 : 1;
  const answer = Math.abs(groups[0] - groups[1]);
  const options = noZero(numberChoices(rng, answer, 10));
  // the ladder of «скільки»: said, the shells without a pair counted one by one, the right bubble
  const hint = generateCount(1, rng).hint as Hint | null;
  return { kind: 'heaps', prompt: 'sea_summer_more' as Key, hint, options, answer, groups, bigger };
}

const COL = 0.52, ROW = 0.52;   // m between two shells of a row, between two rows
const BETWEEN = 0.42;           // m more between the two heaps
const SIZE = 0.85;              // a shell of the request
const HIGH = 0.45;              // m over the floor: clear of the sand, where it rises too
const TILT = 0.85;              // rad: the fan turned up to the camera over the task
const FIND_R = 0.3;             // m: a shell, for a finger

/** Where the shells of the heaps lie, in the frame of the place: heap 0 farther, heap 1 nearer, column under column. */
export function heapPlaces(groups: readonly number[]): { at: THREE.Vector3; heap: number; i: number }[] {
  const rows = groups.map((n) => Math.ceil(n / 5));
  const deep = (rows[0] + rows[1] - 1) * ROW + BETWEEN;
  return groups.flatMap((n, heap) => Array.from({ length: n }, (_, i) => {
    const row = (heap ? rows[0] : 0) + Math.floor(i / 5);
    return { at: new THREE.Vector3((2 - (i % 5)) * COL, HIGH, deep / 2 - row * ROW - heap * BETWEEN), heap, i };
  }));
}

/** The floor of the request: the two heaps, a soft mat of its colour under each. */
export function heapThings(spec: HeapsSpec): AskedThings {
  const object = new THREE.Group();
  const places = heapPlaces(spec.groups);
  const geometry = scallopGeometry();
  const material = shellMaterial();
  const matGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  const heaps = spec.groups.map((n, heap) => {
    const group = new THREE.Group();
    const own = places.filter((p) => p.heap === heap);
    const shells = own.map((p) => {
      const m = new THREE.Mesh(geometry, material.clone());
      (m.material as THREE.MeshStandardMaterial).color.set(HEAP_COLOURS[heap]);
      m.position.copy(p.at);
      // the fan turned up to her, the hinge toward her
      m.rotation.set(-TILT, ((p.i * 3) % 5 - 2) * 0.09, 0, 'YXZ');
      m.scale.setScalar(SIZE);
      group.add(m);
      return m;
    });
    const zs = own.map((p) => p.at.z), xs = own.map((p) => p.at.x);
    const mat = new THREE.Mesh(matGeo, new THREE.MeshBasicMaterial({ color: '#2f7fa8', transparent: true, opacity: 0.45, depthWrite: false }));
    mat.position.set((Math.max(...xs) + Math.min(...xs)) / 2, HIGH - 0.22, (Math.max(...zs) + Math.min(...zs)) / 2);
    mat.scale.set((Math.max(...xs) - Math.min(...xs)) / 2 + 0.34, 1, (Math.max(...zs) - Math.min(...zs)) / 2 + 0.24);
    group.add(mat);
    object.add(group);
    return { group, shells, mat: mat.material as THREE.MeshBasicMaterial };
  });
  const big = spec.bigger;
  // the shells of the bigger heap that have no pair in the other: what «на скільки» is
  const spare = places.filter((p) => p.heap === big && p.i >= spec.groups[1 - big]);
  const marked = new Set<number>();
  let found = false, lit: number | null = null, told = 0, pulsing = false, rocked: { heap: number; t: number } | null = null;
  return {
    object,
    at: spare.map((p) => p.at),
    extent: { side: 2 * COL + FIND_R + 0.1, depth: Math.max(...places.map((p) => Math.abs(p.at.z))) + 0.25 },
    light: (i) => { lit = i; },
    mark: (i) => { if (marked.has(i)) marked.delete(i); else marked.add(i); },
    update: (t) => {
      if (rocked && rocked.t < 0) rocked.t = t;
      const k = rocked ? t - rocked.t : 1;
      heaps.forEach((h, heap) => {
        h.group.position.x = rocked?.heap === heap && k < 0.5 ? Math.sin(k * 30) * 0.08 * (1 - k / 0.5) : 0;
        h.mat.color.set(found && heap === big ? '#b98a10' : '#2f7fa8');
        const beat = pulsing && !found && heap === big ? 1 + 0.18 * (0.5 + 0.5 * Math.sin(t * 6)) : 1;
        for (const s of h.shells) s.scale.setScalar(SIZE * beat);
      });
      spare.forEach((p, i) => {
        const on = i === lit || marked.has(i);
        const m = heaps[big].shells[p.i];
        if (found) m.scale.setScalar(SIZE * (on ? 1.35 : 1));
        (m.material as THREE.MeshStandardMaterial).emissive.set(on ? '#806000' : '#000000');
      });
      if (rocked && k >= 0.5) rocked = null;
    },
    dispose: () => {
      geometry.dispose(); matGeo.dispose(); material.dispose();
      for (const h of heaps) { h.mat.dispose(); for (const s of h.shells) (s.material as THREE.Material).dispose(); }
    },
    // any shell of a heap stands for its heap
    search: {
      at: places.map((p) => p.at),
      r: FIND_R,
      wanted: (i) => places[i].heap === big,
      taken: (i) => found && places[i].heap === big,
      take: () => { found = true; },
      rock: (i) => { rocked = { heap: places[i].heap, t: -1 }; },
      // the first slip only rocks the heap; the bigger one beats from the second on
      pulse: (i) => { if (i === null) { pulsing = false; return; } pulsing = ++told > 1; },
      done: () => found,
    },
  };
}

/** What stays by Khvylia once it is solved: a ring of shells of both colours, one mesh of instances. */
export function buildShellRing(scene: THREE.Scene, at: { x: number; z: number }, groundY: (x: number, z: number) => number) {
  const n = 16, geometry = scallopGeometry(), material = shellMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.name = 'sea-summer-made'; mesh.castShadow = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), size = new THREE.Vector3(0.8, 0.8, 0.8), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = at.x + Math.cos(a) * 1.15, z = at.z + Math.sin(a) * 1.15;
    mesh.setMatrixAt(i, m4.compose(p.set(x, groundY(x, z) + 0.05, z), q.setFromAxisAngle(up, -a), size));
    mesh.setColorAt(i, c.set(HEAP_COLOURS[i % 2]));
  }
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return { mesh, dispose: () => { scene.remove(mesh); geometry.dispose(); material.dispose(); mesh.dispose(); } };
}
