import * as THREE from 'three';
import { fbm, mulberry32, vnoise } from '../../../core/util';
import { LANDS, LAND_IDS, RADIUS, RINK, RINK_HALF, type LandId } from '../layout';

/**
 * The ground of the reserve: one flat mesh of small triangles, each its own colour, so the lands run into the grass with
 * ragged edges and trodden paths lead from the keeper's yard to each of them (one draw call). `groundColour` is plain
 * numbers, tested alone.
 */

/**
 * The ground colour of each land and of the grass round them: two tones mixed in patches. The polar snow is a cool
 * grey-blue, not white: lit near-white blurs under the bloom (src/core/renderer.ts) and drowned the northern lights.
 */
export const GROUND: Record<LandId | 'grass', readonly [string, string]> = {
  grass: ['#8fbf6a', '#a6cf7c'], yard: ['#c2ad82', '#d0bd93'], forest: ['#55904a', '#6fa556'], steppe: ['#d6c374', '#c5bd66'],
  shore: ['#e8d7a4', '#f1e3b8'], desert: ['#eec982', '#f5d796'], polar: ['#cfdde8', '#dbe6ee'],
};
/** The paths' earth, and what a path is in the snow and in the sand (trodden, a little darker). */
export const PATH = { earth: '#b89a70', polar: '#b4c6d6', desert: '#dcb470' } as const;
/** The wet sand by the sea, the ice of the rink. */
export const WET = '#c4b184', ICE = ['#a9cfe4', '#bcdbea'] as const;
/** m: half a path's width. */
export const PATH_HALF = 1.15;

/** The sea by the shore, the pool of the oasis (./water.ts draws them). */
export const SEA = { x: LANDS.shore.x + 9, z: LANDS.shore.z - 6, r: 9 } as const;
export const POOL = { x: LANDS.desert.x - 6, z: LANDS.desert.z + 5, r: 3 } as const;

/** m from (x, z) to the path from the yard's middle to the middle of `land`. */
export function toPath(x: number, z: number, land: Exclude<LandId, 'yard'>): number {
  const l = LANDS[land], t = Math.min(1, Math.max(0, (x * l.x + z * l.z) / (l.x * l.x + l.z * l.z)));
  return Math.hypot(x - l.x * t, z - l.z * t);
}
/** Whether (x, z) is on a path (within `margin` of its edge). */
export const onPath = (x: number, z: number, margin = 0): boolean =>
  LAND_IDS.some((id) => id !== 'yard' && toPath(x, z, id) < PATH_HALF + margin);

/** The colour of the ground at (x, z), as '#rrggbb'. */
export function groundColour(x: number, z: number): string {
  const patch = fbm(x * 0.14 + 5, z * 0.14 + 9, 3) > 0.5 ? 1 : 0;
  const ragged = (vnoise(x * 0.32, z * 0.32) - 0.5) * 3.2;
  let land: LandId | 'grass' = 'grass';
  for (const id of LAND_IDS) if (Math.hypot(x - LANDS[id].x, z - LANDS[id].z) + ragged < LANDS[id].r) land = id;
  if (Math.max(Math.abs(x - RINK.x), Math.abs(z - RINK.z)) < RINK_HALF) return ICE[patch];
  if (Math.hypot(x - SEA.x, z - SEA.z) + ragged * 0.5 < SEA.r + 1.4) return WET;
  if (Math.hypot(x - POOL.x, z - POOL.z) + ragged * 0.4 < POOL.r + 0.9) return '#8fae62';   // the oasis's green rim
  const wobble = (vnoise(x * 0.6 + 7, z * 0.6) - 0.5) * 0.8;
  if (LAND_IDS.some((id) => id !== 'yard' && toPath(x, z, id) + wobble < PATH_HALF))
    return land === 'polar' ? PATH.polar : land === 'desert' ? PATH.desert : PATH.earth;
  // the sand's ripples run across the desert
  if (land === 'desert') return GROUND.desert[Math.sin((x + z) * 1.5 + vnoise(x * 0.2, z * 0.2) * 5) > 0.55 ? 0 : 1];
  return GROUND[land][patch];
}

/** m: the side of a cell of the ground; how far past the reserve's edge it goes on. */
const CELL = 1.25, BEYOND = 30;

/** Patches of light and shade over the ground, as the first world's meadow has. */
const light = (x: number, z: number) => 0.9 + 0.2 * fbm(x * 0.33 + 40, z * 0.33, 2);

export function groundMesh(): THREE.Mesh {
  const R = RADIUS + BEYOND, n = Math.ceil((2 * R) / CELL), rand = mulberry32(64);
  const xs = new Float32Array((n + 1) * (n + 1)), zs = new Float32Array(xs.length);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = j * (n + 1) + i;
    xs[k] = -R + i * CELL + (rand() - 0.5) * CELL * 0.6;
    zs[k] = -R + j * CELL + (rand() - 0.5) * CELL * 0.6;
  }
  const pos: number[] = [], col: number[] = [], c = new THREE.Color(), mid = new THREE.Color();
  const tri = (a: number, b: number, d: number) => {
    const x = (xs[a] + xs[b] + xs[d]) / 3, z = (zs[a] + zs[b] + zs[d]) / 3;
    if (Math.hypot(x, z) > R) return;
    // half its own flat tone, half each corner's: the facets and the edges of the paths run softly into each other
    mid.set(groundColour(x, z));
    const own = 0.97 + rand() * 0.06;
    for (const v of [a, b, d]) {
      c.set(groundColour(xs[v], zs[v])).lerp(mid, 0.45).multiplyScalar(own * light(xs[v], zs[v]));
      pos.push(xs[v], 0, zs[v]); col.push(c.r, c.g, c.b);
    }
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
    tri(a, d, b); tri(b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.name = 'reserve-ground'; m.receiveShadow = true;
  return m;
}
