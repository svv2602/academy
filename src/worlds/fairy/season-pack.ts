/**
 * The things of the spring and the autumn of the kingdom (WORLD-31 part b; the winter's are ./winter-pack.ts): one pack a
 * season, one draw call, no shadow (src/game/season-things.ts). They stand where the winter's drifts and sled stand -
 * places kept clear of the paths, the tasks and the finds.
 * - the spring: a basket of painted eggs on the spawn meadow (where the sled is in the winter), bunches of pussy willow
 *   in the places of the drifts (`SPOTS`);
 * - the autumn: three pumpkins and a sheaf of wheat in the basket's place, heaps of fallen leaves in the drifts' places.
 */
import * as THREE from 'three';
import { buildSeasonPack, placeAt as m4, seasonPart as part } from '../../game/season-things';
import { DRIFTS, SLED } from './winter-pack';
import { reserved } from './scenery';

/**
 * The places of the willow and of the heaps of leaves: those of the winter's drifts clear of the tasks, the finds and the
 * path by their whole reach (a drift is flat snow and may lie by a task's place; a bush of twigs may not).
 */
export const SPOTS = DRIFTS.filter(([x, z, r]) => !reserved(x, z, r));

/** The colours of the painted eggs (pysanky), round the basket. */
export const EGGS = ['#e2364b', '#f6b81c', '#3f8fdd', '#5fbf58', '#a65ad6', '#ff7aa8'] as const;
const WICKER = '#c98d4a', WICKER_DARK = '#9b6532', TWIG = '#7a4a2e', CATKIN = '#eef0f2', JAR = '#bfe3ea';
const PUMPKIN = '#f08a24', PUMPKIN_DARK = '#d86a18', STEM = '#6b8a2e', STRAW = '#e7c45a', STRAW_DARK = '#c9a03a', BAND = '#b2452f';
/** The heaps of leaves: the colours of the autumn's leaves (src/game/snow.ts LEAVES: yellow, orange, red). */
const HEAP = ['#e4a52a', '#e06a1e', '#b8361e'] as const, HEAP_CORE = '#9a4a1c';
/** A fallen leaf: a flat pointed diamond, 18 cm long, lying flat. */
const leafGeo = () => new THREE.OctahedronGeometry(0.09, 0).scale(0.7, 0.16, 1.3);


type Y = (x: number, z: number) => number;

function springParts(groundY: Y): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  // the basket: a low wicker bowl, a handle over it, six eggs on top
  {
    const { x, z, facing } = SLED, y = groundY(x, z);
    out.push(part(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 14, 1, true), WICKER, m4(x, y + 0.12, z, facing)));
    out.push(part(new THREE.CircleGeometry(0.33, 14).rotateX(-Math.PI / 2), WICKER_DARK, m4(x, y + 0.19, z, facing)));
    out.push(part(new THREE.TorusGeometry(0.33, 0.025, 5, 16, Math.PI), WICKER_DARK, m4(x, y + 0.22, z, facing)));
    out.push(part(new THREE.TorusGeometry(0.34, 0.03, 5, 18), WICKER_DARK, m4(x, y + 0.24, z, 0, 1, 1, 1, Math.PI / 2)));
    EGGS.forEach((c, i) => {
      const a = (i / EGGS.length) * Math.PI * 2 + facing, r = i === EGGS.length - 1 ? 0 : 0.17;
      out.push(part(new THREE.SphereGeometry(0.075, 8, 6), c, m4(x + Math.cos(a) * r, y + 0.26, z + Math.sin(a) * r, a, 1, 1.3, 1, 0.5)));
    });
  }
  // the pussy willow: in the first two drifts' places a jar of twigs, in the others a low bush of twigs; white catkins along each twig
  SPOTS.forEach(([x, z, r], k) => {
    const y = groundY(x, z), jar = k < 2, n = jar ? 5 : 7;
    if (jar) out.push(part(new THREE.CylinderGeometry(0.16, 0.13, 0.32, 10), JAR, m4(x, y + 0.16, z)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + x, lean = 0.18 + (i % 3) * 0.08, h = (jar ? 0.9 : 1.1) + (i % 2) * 0.25;
      const bx = x + (jar ? 0 : Math.cos(a) * r * 0.25), bz = z + (jar ? 0 : Math.sin(a) * r * 0.25), by = y + (jar ? 0.2 : 0);
      const dx = Math.cos(a) * Math.sin(lean), dz = Math.sin(a) * Math.sin(lean), up = Math.cos(lean);
      const twig = new THREE.CylinderGeometry(0.012, 0.02, h, 4).translate(0, h / 2, 0);
      out.push(part(twig, TWIG, new THREE.Matrix4().compose(new THREE.Vector3(bx, by, bz), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, up, dz)), new THREE.Vector3(1, 1, 1))));
      for (let j = 1; j <= 4; j++) {
        const t = (j / 5) * h;
        out.push(part(new THREE.SphereGeometry(0.035, 4, 3), CATKIN, m4(bx + dx * t, by + up * t, bz + dz * t, 0, 1, 1.5, 1)));
      }
    }
  });
  return out;
}

function autumnParts(groundY: Y): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  // three pumpkins where the basket of the spring stands, a sheaf of wheat behind them
  {
    const { x, z, facing } = SLED;
    const at = (ox: number, oz: number) => [x + Math.cos(facing) * ox + Math.sin(facing) * oz, z - Math.sin(facing) * ox + Math.cos(facing) * oz] as const;
    // a pumpkin: a squashed ball ribbed by a squashed ring of eight smaller balls round its middle, a green stem
    ([[0, 0, 0.3], [0.5, 0.15, 0.22], [-0.2, 0.45, 0.18]] as const).forEach(([ox, oz, r], i) => {
      const [px, pz] = at(ox, oz), y = groundY(px, pz) + r * 0.6, tone = i === 1 ? PUMPKIN_DARK : PUMPKIN;
      out.push(part(new THREE.SphereGeometry(r, 12, 8), tone, m4(px, y, pz, i, 1, 0.68, 1)));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + i;
        out.push(part(new THREE.SphereGeometry(r * 0.42, 6, 5), k % 2 ? tone : PUMPKIN_DARK, m4(px + Math.cos(a) * r * 0.66, y, pz + Math.sin(a) * r * 0.66, -a, 0.75, 1.45, 1)));
      }
      out.push(part(new THREE.CylinderGeometry(0.028, 0.04, r * 0.5, 5), STEM, m4(px, y + r * 0.72, pz, 0, 1, 1, 1, 0.25)));
    });
    // the sheaf: the stalks narrowed to a red band at the waist, the ears flared over it under a rounded top
    const [sx, sz] = at(-0.15, -0.75), y = groundY(sx, sz);
    out.push(part(new THREE.CylinderGeometry(0.13, 0.22, 0.5, 10), STRAW, m4(sx, y + 0.25, sz)));
    out.push(part(new THREE.CylinderGeometry(0.145, 0.145, 0.07, 10), BAND, m4(sx, y + 0.52, sz)));
    out.push(part(new THREE.CylinderGeometry(0.3, 0.13, 0.36, 10), STRAW_DARK, m4(sx, y + 0.72, sz)));
    out.push(part(new THREE.SphereGeometry(0.3, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), STRAW_DARK, m4(sx, y + 0.9, sz, 0, 1, 0.45, 1)));
  }
  // heaps of fallen leaves in the drifts' places: a low dark core under a mound of flat leaves of the three colours,
  // turned every way, and a few blown off round it - a heap reads as leaves by its ragged edge, not as a stone
  SPOTS.forEach(([x, z, r], k) => {
    const y = groundY(x, z), R = r * 0.5, H = 0.4;
    out.push(part(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), HEAP_CORE, m4(x, y - 0.05, z, 0, R * 0.85, H * 0.8, R * 0.8)));
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996 + k, t = Math.sqrt(((i * 37) % 46) / 46), d = t * R;
      const lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d * 0.85, ly = y - 0.04 + H * Math.sqrt(Math.max(0, 1 - t * t));
      out.push(part(leafGeo(), HEAP[(i + k) % 3], m4(lx, ly, lz, a * 1.7, 1, 1, 1, 0.5 - ((i * 13) % 10) / 10)));
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 0.97 + k * 2, d = R * (1.05 + ((i * 7) % 10) / 12), lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d;
      out.push(part(leafGeo(), HEAP[(i + k + 1) % 3], m4(lx, groundY(lx, lz) + 0.02, lz, a * 2.3)));
    }
  });
  return out;
}

/** The pack of the spring or the autumn of the kingdom, or null in the summer and the winter. */
export function buildSeasonThings(scene: THREE.Scene, season: string, groundY: Y): THREE.Mesh | null {
  if (season === 'spring') return buildSeasonPack(scene, springParts(groundY), 'spring-pack');
  if (season === 'autumn') return buildSeasonPack(scene, autumnParts(groundY), 'autumn-pack');
  return null;
}
