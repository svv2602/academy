import * as THREE from 'three';
import { instancedPack, type Placement } from '../../core/instancing';
import { fbm, mulberry32, vnoise } from '../../core/util';
import { TUFT, motes, tuftParts, type MotesLook, type TuftLook } from '../../game/meadow/meadow';
import { COLLECT, DAILY_PLACES } from './collect';
import { TASK_SPOTS, TASK_SPOT_CLEAR } from './creatures';
import { PIP_PLACE, SIGN_POST } from './en-places';
import { EASEL, ISLANDS, MYSTERY_SPOTS, RAIL } from './layout';
import { TASK_CLEAR } from './scenery';
import { colliders, height, islandAt, pathDist, type Collider } from './terrain';

/**
 * The life of the Sky Islands (WORLD-30, season 3): what the first world has and the sky did not - grass on the islands'
 * tops swaying in the wind (K3), the fluff of the dandelions and the little star-fireflies drifting round the heroine
 * (K5, K6: one Points of the meadow's motes, the fireflies its second colour). Each one batch for the whole world, no
 * shadow, from the shared meadow (src/game/meadow/). Always there - the world is alive with no magic; the magic thickens
 * the drift round her.
 */

/** m: the grass keeps this far inside an island's rail, off a way's middle line, round a collider. */
export const RAIL_CLEAR = 0.6, PATH_CLEAR = 1.4, COLLIDER_CLEAR = 0.3;
/** m round a find, the place of a find of the day, a mysterious star, Pip's and the sign's places: nothing hides them. */
export const FIND_CLEAR = 2.5;

/** The places kept clear (read when asked: ./creatures.ts and ./scenery.ts load the world's parts). */
export function keepPlaces(): readonly { x: number; z: number; r: number }[] {
  return [
    ...TASK_SPOTS.map((p) => ({ x: p.x, z: p.z, r: TASK_SPOT_CLEAR })),
    ...TASK_CLEAR.map((p) => ({ x: p.x, z: p.z, r: p.r })),
    { x: EASEL.x, z: EASEL.z, r: 4 },
    ...[...COLLECT.items, ...DAILY_PLACES, ...MYSTERY_SPOTS, PIP_PLACE, SIGN_POST].map((p) => ({ x: p.x, z: p.z, r: FIND_CLEAR })),
  ];
}

/** Whether something small may grow at (x, z): on an island inside its rail, off the ways, the colliders and the places kept clear. */
export function groundFree(x: number, z: number, blocked: readonly Collider[] = colliders): boolean {
  const on = islandAt(x, z);
  if (!on) return false;
  const i = ISLANDS[on];
  return Math.hypot(x - i.x, z - i.z) < i.r - RAIL - RAIL_CLEAR && pathDist(x, z) > PATH_CLEAR
    && blocked.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + COLLIDER_CLEAR) && keepPlaces().every((p) => Math.hypot(p.x - x, p.z - z) > p.r);
}

/** K3: light tufts on the islands' tops, swaying more than the fairies' (it is windy up there); thicker by the ways. */
export const GRASS = 2500;
export const GRASS_LOOK: TuftLook = { base: '#6fbf63', tip: '#e4f7b0', height: [0.2, 0.18], width: 0.04, hue: [0.25, 0.08], sat: 0.3, light: [0.78, 0.14], sway: 5.5 };
/** m off a way's middle line where the grass grows thickest, and the thickness there and elsewhere. */
export const GRASS_EDGE = 3.5, GRASS_THICK = { edge: 1, field: 0.6 };
export const GRASS_MESH = 'sky-grass';

/**
 * The tufts are placed here, island by island (the meadow's grassTufts scatters round one middle: over the sky that is
 * mostly the void between the islands), as many on each as its free ground's share, and drawn by the meadow's own tuft
 * (tuftParts) in one pack.
 */
export function placeSkyGrass(blocked: readonly Collider[] = colliders): Placement[] {
  const rnd = mulberry32(79), isles = Object.values(ISLANDS), area = isles.reduce((n, i) => n + i.r * i.r, 0);
  const items: Placement[] = [];
  for (const i of isles) {
    const want = Math.round((GRASS * i.r * i.r) / area);
    for (let got = 0, tries = 0; got < want && tries < want * 12; tries++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * i.r, x = i.x + Math.cos(a) * r, z = i.z + Math.sin(a) * r;
      if (!groundFree(x, z, blocked)) continue;
      if (vnoise(x * 0.35, z * 0.35) < 1 - (pathDist(x, z) < GRASS_EDGE ? GRASS_THICK.edge : GRASS_THICK.field)) continue;
      items.push({ x, z, s: 0.8 + rnd() * 0.9, rot: rnd() * 6.28 }); got++;
    }
  }
  return items;
}

export function buildSkyGrass(scene: THREE.Scene, blocked: readonly Collider[] = colliders): THREE.InstancedMesh | null {
  const L = { ...TUFT, ...GRASS_LOOK }, rnd = mulberry32(80);
  const { geo, mat } = tuftParts(L, rnd);
  const items = placeSkyGrass(blocked);
  const tints = items.map((t) => new THREE.Color().setHSL(L.hue[0] + fbm(t.x * 0.06, t.z * 0.06, 2) * L.hue[1], L.sat, L.light[0] + rnd() * L.light[1]));
  const mesh = instancedPack(scene, height, geo, mat, items, false, tints);
  if (!mesh) return null;
  mesh.name = GRASS_MESH;
  mesh.castShadow = false;
  return mesh;
}

/**
 * K5 and K6: the dandelions' fluff (white) and the star-fireflies (gold, AIR_LOOK.second) round the heroine; AIR.base with
 * no magic, up to AIR.full with all of it.
 */
export const AIR = { base: 200, full: 400 };
export const AIR_LOOK: MotesLook = { color: [0.95, 0.97, 1], second: { color: [1, 0.84, 0.4], share: 0.45 }, size: [0.09, 0.08], height: [0.3, 4.5], seed: 83 };

export interface SkyAir {
  readonly points: THREE.Points;
  /** Each frame before the picture: round the heroine at `at`, sized for the screen. */
  follow(at: THREE.Vector3, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void;
  /** 0..1 of the magic back: how many of them are drawn. */
  grow(alive: number): void;
}

export function buildSkyAir(scene: THREE.Scene): SkyAir {
  const before = new Set(scene.children);
  const m = motes(scene, AIR.base, AIR.full / AIR.base - 1, AIR_LOOK);
  const points = scene.children.find((o): o is THREE.Points => o instanceof THREE.Points && !before.has(o))!;
  points.name = 'sky-air';
  return {
    points,
    follow: (at, renderer, camera) => {
      m.uCenter.value.copy(at);
      m.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
    grow: (k) => { points.geometry.setDrawRange(0, AIR.base + Math.round((AIR.full - AIR.base) * THREE.MathUtils.clamp(k, 0, 1))); },
  };
}
