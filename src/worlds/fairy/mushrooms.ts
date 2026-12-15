import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRAVITY } from '../../core/tuning';
import { REACH_ROCK, gladeRocks, rockTops } from './hiding';
import { GLADE } from './layout';
import { STEP_UP } from './collect';
import { colliders, height } from './terrain';

/**
 * The springy mushrooms of the Fairy Kingdom (the plan «dynamic and playable» of 2026-12-15, task D2): a place to sit
 * on the rocks of the waterfall glade's ring, the one the customer asked for on 2026-12-09, has been out of reach since
 * the free flight was taken out. Now, outside the ring on the valley's side, a low pink cap throws her up when she lands on
 * it (WorldGround.bounce), onto the wide cap of a tall coral mushroom, and from that cap one hop gets her onto the top of
 * the nearest rock (hiding.ts REACH_ROCK). She steps down any side: down is a fall to the ground, or onto the springy
 * cap, which throws her up again, no harm. Pure: ./mushrooms.test.ts plays the way up by the game's own rules.
 */

/** A cap she stands on: where, its radius, its top (m over the sea level) and the throw (m/s) of a landing on it, if any. */
export interface Cap { x: number; z: number; r: number; top: number; spring: number | null; stem: number }

/** m from the middle of the rock: where the tall mushroom and the springy one stand on the line out from the glade. */
export const STEP_OUT = 3.4, SPRING_OUT = 6.6;
/** m: the tall cap's top under the rock's top (a hop of 1.2 m gets over it), and how far over the tall cap the throw reaches. */
export const UNDER_ROCK = 0.7, OVER_CAP = 0.5;
/** The springy cap: its height over its ground, m. */
export const LOW = 0.7;

const rock = (): { x: number; z: number; top: number; dir: number } => {
  const k = rockTops()[REACH_ROCK];
  return { x: k.x, z: k.z, top: k.top, dir: Math.atan2(k.x - GLADE.x, k.z - GLADE.z) };
};
const out = (d: number) => { const k = rock(); return { x: k.x + Math.sin(k.dir) * d, z: k.z + Math.cos(k.dir) * d }; };

/** The two caps: the tall one first, then the springy one. */
export function caps(): Cap[] {
  const k = rock(), s = out(STEP_OUT), b = out(SPRING_OUT);
  const stepTop = k.top - UNDER_ROCK, lowTop = height(b.x, b.z) + LOW;
  const spring = Math.sqrt(2 * GRAVITY * (stepTop + OVER_CAP - lowTop));
  return [
    { ...s, r: 1.3, top: stepTop, spring: null, stem: height(s.x, s.z) },
    { ...b, r: 0.95, top: lowTop, spring, stem: height(b.x, b.z) },
  ];
}
export const CAPS: readonly Cap[] = caps();

/** The top of the cap under (x, z) when her feet at `feet` are up to STEP_UP below it (WorldGround.support), else null. */
export function capSupport(x: number, z: number, feet: number): number | null {
  for (const c of CAPS) if (Math.hypot(x - c.x, z - c.z) <= c.r && feet >= c.top - STEP_UP) return c.top;
  return null;
}

/** The throw of a landing at (x, z) (WorldGround.bounce): the springy cap's, null elsewhere. */
export function springAt(x: number, z: number): number | null {
  for (const c of CAPS) if (c.spring !== null && Math.hypot(x - c.x, z - c.z) <= c.r) return c.spring;
  return null;
}

/** The stems hold her off (a cap's lets her over it once she is up there, as a stump's); the tall one's cap is above her head. */
export function mushroomColliders(): void {
  // the rock they lead to: its body holds her off like the other rocks' (./secrets.ts), but only below its top - from a cap
  // she hops onto it, and a rock that blocked her at its whole radius would keep her off a top she cannot stand on from beside
  const k = rock(), body = gladeRocks()[REACH_ROCK];
  colliders.push({ x: k.x, z: k.z, r: body.r * 0.9, top: k.top - STEP_UP });
  for (const c of CAPS) colliders.push({ x: c.x, z: c.z, r: c.spring === null ? 0.4 : c.r, top: c.top - STEP_UP });
}

function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

/** Both mushrooms as one mesh in world coordinates: stems, flat-topped caps with a dome under, pale spots. */
export function mushroomGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const c of CAPS) {
    const cap = c.spring === null ? '#ff7f5f' : '#e86aa8', spot = '#fff4e6';
    const under = c.top - 0.22, h = under - c.stem + 0.3;
    parts.push(paint(new THREE.CylinderGeometry(0.3, 0.42, h, 9).translate(c.x, c.stem - 0.3 + h / 2, c.z), '#f3ead8'));
    parts.push(paint(new THREE.SphereGeometry(1, 14, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(c.r, 0.28 * c.r, c.r).translate(c.x, under, c.z), cap));
    parts.push(paint(new THREE.CylinderGeometry(c.r * 0.93, c.r, 0.22, 14).translate(c.x, c.top - 0.11, c.z), cap));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + c.x, d = c.r * (i % 2 ? 0.35 : 0.65);
      parts.push(paint(new THREE.SphereGeometry(0.13 * c.r + 0.05, 6, 3).scale(1, 0.25, 1).translate(c.x + Math.sin(a) * d, c.top + 0.005, c.z + Math.cos(a) * d), spot));
    }
  }
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
}

/** The mushrooms in the scene (one draw call) and their stems among the colliders. */
export const placed: { mesh: THREE.Mesh | null } = { mesh: null };
/** m: the mushrooms are drawn from this near (the star flower's frame turns them on and off, ./star-flower-play.ts). */
export const DRAW_R = 55;
export function buildMushrooms(scene: THREE.Scene): THREE.Mesh {
  mushroomColliders();
  const mesh = new THREE.Mesh(mushroomGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
  mesh.name = 'springy-mushrooms'; mesh.castShadow = false; mesh.receiveShadow = true;
  scene.add(mesh);
  placed.mesh = mesh;
  return mesh;
}
