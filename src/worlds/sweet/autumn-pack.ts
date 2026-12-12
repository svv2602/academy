/**
 * The fair of the Sweet Land (WORLD-31 step 7, docs/worlds/seasons.md: flags, balloons, a great cake at the square - one
 * pack a place): strings of flags on poles, bunches of balloons by the way in, a cake of three tiers, heaps of pumpkins at
 * the square and the market, and once Tyanuchka's fair is done (its sticker in the save) his prize heap with a rosette by
 * him. One geometry of vertex colours under one material: one draw call, built once on the entry into the autumn.
 */
import * as THREE from 'three';
import { paint, type Part } from './landmarks';
import { ZONES } from './layout';

type Spot = { readonly x: number; readonly z: number };
const by = (zone: 'square' | 'market', x: number, z: number): Spot => ({ x: ZONES[zone].x + x, z: ZONES[zone].z + z });

/** The strings of flags: each from a pole to a pole. */
export const FLAGS: readonly (readonly [Spot, Spot])[] = [
  [by('square', -3.5, 2), by('square', -9.5, 3)],
  [by('square', 4, 3.5), by('square', 3.5, 11.5)],
  [by('square', -2, -4), by('square', 4.5, -6)],
];
/** The bunches of balloons. */
export const BALLOONS: readonly Spot[] = [by('square', -5, -4.5), by('square', 1.5, 12.5), by('square', -9.5, 7), by('square', 9.5, 7), by('square', -4.5, 12)];
/** The great cake of the fair. */
export const CAKE = by('square', 7, -8);
/** The heaps of pumpkins. */
export const PUMPKINS: readonly Spot[] = [by('square', -2.5, 4), by('square', 3.5, -8.5), by('square', -8, -4.5), by('market', 6, -1), by('market', -4, -3)];
/** His prize heap: by Tyanuchka, at his side. */
export const PRIZE = by('market', -1.5, 7.5);

const STICK = '#fff4ea', CREAM = '#fff4ea', SPONGE = '#f3c27c', ICING = '#ff9ec4', CHERRY = '#e8364f', FLAME = '#ffd35c';
const PENNANTS = ['#ff5a6e', '#ffc93c', '#5cc8ff', '#7bd36a', '#b78bff'];
const BALLS = ['#ff5a8a', '#ffc93c', '#5cc8ff', '#b78bff', '#7bd36a'];
const GOURD = ['#f7892b', '#ffab33', '#e96b23'], STEM = '#4f9a3f';
const POLE = 2.9, SAG = 0.45;

const pole = (): Part[] => [
  [new THREE.CylinderGeometry(0.06, 0.08, POLE, 6).translate(0, POLE / 2, 0), STICK],
  [new THREE.IcosahedronGeometry(0.13, 0).translate(0, POLE + 0.08, 0), ICING],
];

/** A string of flags from the pole at `a` to the pole at `b`, sagging in the middle. */
function bunting(a: THREE.Vector3, b: THREE.Vector3): Part[] {
  const at = (k: number) => a.clone().lerp(b, k).add(new THREE.Vector3(0, POLE - SAG * 4 * k * (1 - k), 0));
  const n = Math.max(6, Math.round(a.distanceTo(b) / 0.55)), out: Part[] = [];
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
  for (let i = 0; i < n; i++) {
    const from = at(i / n), to = at((i + 1) / n), mid = from.clone().add(to).multiplyScalar(0.5), d = to.clone().sub(from);
    const line = new THREE.BoxGeometry(d.length(), 0.03, 0.03);
    line.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize())).translate(mid.x, mid.y, mid.z);
    out.push([line, STICK]);
    // a pennant: a flat cone of three sides, its point down
    out.push([new THREE.ConeGeometry(0.2, 0.42, 3).rotateX(Math.PI).scale(1, 1, 0.2).rotateY(yaw).translate(mid.x, mid.y - 0.23, mid.z), PENNANTS[i % PENNANTS.length]]);
  }
  return out;
}

/** A bunch of balloons at the origin on their strings from a little weight. */
function balloons(kind: number): Part[] {
  const out: Part[] = [[new THREE.CylinderGeometry(0.16, 0.2, 0.18, 8).translate(0, 0.09, 0), CREAM]];
  const tops: readonly (readonly [number, number, number])[] = [[0, 3.1, 0], [0.5, 2.6, 0.2], [-0.48, 2.7, 0.1], [0.12, 2.35, -0.45], [-0.15, 2.2, 0.45]];
  tops.forEach(([x, y, z], i) => {
    const end = new THREE.Vector3(x, y - 0.4, z), start = new THREE.Vector3(0, 0.18, 0), d = end.clone().sub(start);
    const string = new THREE.CylinderGeometry(0.008, 0.008, d.length(), 3);
    string.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))
      .translate(d.x / 2, start.y + d.y / 2, d.z / 2);
    const color = BALLS[(kind + i) % BALLS.length];
    out.push([string, STICK]);
    out.push([new THREE.IcosahedronGeometry(0.34, 1).scale(1, 1.2, 1).translate(x, y, z), color]);
    out.push([new THREE.ConeGeometry(0.07, 0.1, 5).translate(x, y - 0.43, z), color]);
  });
  return out;
}

/** The great cake: three tiers on a plate, icing on each, candles with their flames on the top. */
function cake(): Part[] {
  const out: Part[] = [[new THREE.CylinderGeometry(1.25, 1.35, 0.14, 20).translate(0, 0.07, 0), CREAM]];
  let y = 0.14;
  for (const [r, h] of [[1.1, 0.65], [0.8, 0.55], [0.5, 0.48]] as const) {
    out.push([new THREE.CylinderGeometry(r, r, h, 20).translate(0, y + h / 2, 0), SPONGE]);
    out.push([new THREE.TorusGeometry(r, 0.09, 6, 24).rotateX(Math.PI / 2).translate(0, y + h, 0), ICING]);
    out.push([new THREE.CylinderGeometry(r, r, 0.08, 20).translate(0, y + h, 0), ICING]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      out.push([new THREE.IcosahedronGeometry(0.08, 0).translate(Math.cos(a) * r, y + h * 0.45, Math.sin(a) * r), CHERRY]);
    }
    y += h;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3;
    out.push([new THREE.CylinderGeometry(0.035, 0.035, 0.34, 5).translate(x, y + 0.2, z), PENNANTS[i % PENNANTS.length]]);
    out.push([new THREE.OctahedronGeometry(0.07).scale(1, 1.6, 1).translate(x, y + 0.47, z), FLAME]);
  }
  return out;
}

/** A pumpkin of the radius `r` standing on y = 0: five ribs round the middle and a stem. */
export function pumpkin(r: number, color: string, stem = STEM): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    out.push([new THREE.SphereGeometry(r * 0.64, 7, 5).scale(1, 1.15, 1).translate(Math.cos(a) * r * 0.42, r * 0.72, Math.sin(a) * r * 0.42), color]);
  }
  out.push([new THREE.CylinderGeometry(r * 0.1, r * 0.14, r * 0.45, 5).translate(0, r * 1.5, 0), stem]);
  return out;
}

/** The parts stood at x, z on the ground y. */
const stand = (parts: Part[], x: number, y: number, z: number): Part[] => parts.map(([g, c]) => [g.translate(x, y, z), c]);

const heap = (k: number): Part[] => [
  ...stand(pumpkin(0.36, GOURD[k % 3]), 0, 0, 0), ...stand(pumpkin(0.24, GOURD[(k + 1) % 3]), 0.5, 0, 0.18), ...stand(pumpkin(0.19, GOURD[(k + 2) % 3]), -0.2, 0, 0.46),
];

/** His prize heap: three pumpkins below, one on them, a rosette of the fair on a stick before it. */
function prize(): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    out.push(...stand(pumpkin(0.34, GOURD[i]), Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38));
  }
  out.push(...stand(pumpkin(0.3, GOURD[1]), 0, 0.46, 0));
  out.push([new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5).translate(0.75, 0.75, 0), STICK]);
  out.push([new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12).rotateZ(Math.PI / 2).translate(0.75, 1.55, 0), '#4aa8ff']);
  out.push([new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10).rotateZ(Math.PI / 2).translate(0.75, 1.55, 0), FLAME]);
  return out;
}

export interface SweetAutumnPlaces {
  groundY(x: number, z: number): number;
  /** Tyanuchka's fair is done: his prize heap is by him. */
  made: boolean;
}

/** The fair's things of the Sweet Land as one mesh. */
export function buildSweetAutumnPack(scene: THREE.Scene, p: SweetAutumnPlaces): THREE.Mesh {
  const parts: Part[] = [];
  const put = (made: Part[], t: Spot) => parts.push(...stand(made, t.x, p.groundY(t.x, t.z), t.z));
  for (const [from, to] of FLAGS) {
    put(pole(), from);
    put(pole(), to);
    parts.push(...bunting(new THREE.Vector3(from.x, p.groundY(from.x, from.z), from.z), new THREE.Vector3(to.x, p.groundY(to.x, to.z), to.z)));
  }
  BALLOONS.forEach((t, i) => put(balloons(i), t));
  put(cake(), CAKE);
  PUMPKINS.forEach((t, i) => put(heap(i), t));
  if (p.made) put(prize(), PRIZE);
  const geo = paint(parts);
  for (const [g] of parts) g.dispose();
  geo.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true });
  material.userData.noSnow = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'autumn-pack';
  mesh.userData.noSnow = true;
  mesh.receiveShadow = true;     // casts none: a shadow would be a draw call more in the sun's pass
  scene.add(mesh);
  return mesh;
}
