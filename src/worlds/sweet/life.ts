import { inSlide } from './slide';
import { inJelly } from './jelly';
import * as THREE from 'three';
import { season } from '../../game/season';
import { mulberry32, vnoise } from '../../core/util';
import { cloudPack, grassTufts, motes, type MotesLook, type TuftLook, SEASON_MOTES } from '../../game/meadow/meadow';
import { COLLECT, DAILY_PLACES } from './collect';
import { TASK_CLEAR, TASK_SPOTS, shape, type Bit } from './creatures';
import { BIG_CAKES, PIP_PLACE } from './en-places';
import { FIGURE_AT } from './figure';
import { HIDE_HOME } from './hide';
import { HALF, HOUSE, RIVER_HALF, ZONES, type ZoneId } from './layout';
import { colliders, height, inRoom, onBridge, pathDist, riverDist, type Collider } from './terrain';

/**
 * The life on the ground of the Sweet Land (WORLD-30, the customer's word of 2026-12-06: the child likes the first world
 * best, «более детализирован и интересен при движениях»): candy flowers in drifts over the meadows between the zones,
 * thicker by the ways, and sprinkles with dragees by the ways' edges. Each is one instanced mesh of our own shape over the
 * whole land, casting no shadow: two draw calls. The magic grows the flowers as the first world's (the first `base` of
 * them with none of it, all of them with all of it: `mesh.count`), and pales them with the land by the zones (./magic.ts
 * takes the meshes by their names, LIFE_MESHES). Off the ways, the river, the bridge, the colliders, the places of the
 * tasks and the episodes, the finds and the places of the find of the day: nothing hides a find or stands on a tile.
 */

/** The flowers: with no magic, and with all of it (the magic draws the first of them). */
export const FLOWERS = { base: 600, full: 1000 } as const;
/** The clusters of sprinkles and dragees by the ways. */
export const SPRINKLES = 900;
/** m: the ways' edge the sprinkles lie along (from the middle line of a way), the flowers' band by the ways where they are thicker. */
export const SPRINKLE_BAND: readonly [number, number] = [1.2, 2.8];
export const FLOWER_BAND: readonly [number, number] = [1.3, 6];
/** m: how far a thing of the ground keeps from a way's middle line, from the river's banks, from a collider's edge. */
export const PATH_CLEAR = 1.1, RIVER_CLEAR = 0.8, COLLIDER_CLEAR = 0.3;
/** m: the finds, the places of the find of the day, the tiles of the dance: nothing within this of them. */
export const FIND_CLEAR = 2.5;
/** m: the places of the episodes and Pip's: nothing within this of them (as the creatures keep from the places of the tasks). */
export const PLACE_CLEAR = 3;
/** How much larger than its shape a flower and a cluster of sprinkles are drawn (to read on a phone from the usual camera). */
export const FLOWER_SIZE = 1.6, SPRINKLE_SIZE = 1.5;
/** The names of the meshes: ./magic.ts pales them with the land. */
export const LIFE_MESHES = ['sweet-flowers', 'sweet-sprinkles', 'sweet-grass'] as const;

/**
 * The tiles of Imbir's dance (./dance.ts TILES, by his house: not imported - the dance brings the game's sound and marks
 * here): a circle round them all (./life.test.ts holds every tile inside it, FIND_CLEAR from its edge).
 */
export const DANCE_AREA = { x: HOUSE.x - 0.35, z: HOUSE.z + 6.5, r: 2.6 + FIND_CLEAR } as const;
/**
 * The places nothing of the ground is put near: the tasks (the sign's pot and its spot of change are within TASK_CLEAR of
 * the house's front), the dance, the finds, Pip, the big cakes of his command, the figurine, Imbir's hiding home.
 */
export function keepPlaces(): readonly { x: number; z: number; r: number }[] {
  // made at the first call, not as the module loads: ./magic.ts imports this module and ./creatures.ts imports it
  return keep ??= [
    ...TASK_SPOTS.map((p) => ({ x: p.x, z: p.z, r: TASK_CLEAR })),
    DANCE_AREA,
    ...COLLECT.items.map((p) => ({ x: p.x, z: p.z, r: FIND_CLEAR })),
    ...DAILY_PLACES.map((p) => ({ x: p.x, z: p.z, r: FIND_CLEAR })),
    ...BIG_CAKES.map((p) => ({ x: p.x, z: p.z, r: PLACE_CLEAR })),
    ...[PIP_PLACE, FIGURE_AT, HIDE_HOME].map((p) => ({ x: p.x, z: p.z, r: PLACE_CLEAR })),
  ];
}
let keep: { x: number; z: number; r: number }[] | undefined;

/** Whether a thing of the ground may lie at x, z (`blocked` - the colliders of the land and the characters, built before). */
export function groundFree(x: number, z: number, blocked: readonly Collider[] = colliders): boolean {
  return Math.hypot(x, z) < HALF - 4 && pathDist(x, z) > PATH_CLEAR && riverDist(x, z) > RIVER_HALF + RIVER_CLEAR
    && !onBridge(x, z) && !inRoom(x, z) && !inSlide(x, z, 1) && !inJelly(x, z, 1.5)   // the glaze slide's meadow and the jelly's stay open (./slide.ts, ./jelly.ts)
    && blocked.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + COLLIDER_CLEAR) && keepPlaces().every((p) => Math.hypot(p.x - x, p.z - z) > p.r);
}

/** A flower or a cluster: where, how big, turned how, and a flower's colour. */
export interface Bloom { x: number; z: number; s: number; rot: number; colour: string }

/**
 * The flowers' colours by the zone they grow in: the zone's own sweets (a tint over the white petals). Full colours: the
 * magic pales them with the land, pastel ones were lost on the pale ground (the first pictures, 2026-12-06).
 */
export const ZONE_FLOWERS: Readonly<Record<ZoneId, readonly string[]>> = {
  square: ['#ff8fb8', '#ffb3cf', '#ffe066'], town: ['#ffb07a', '#ffffff', '#ff8fb8'], market: ['#ffe066', '#8fe07a', '#ffb07a'],
  mill: ['#ffb07a', '#ffe066', '#c9a2ff'], garden: ['#7fe0a8', '#ff8fb8', '#ffffff'], bridge: ['#c9a2ff', '#ff8fb8', '#7fe0a8'],
  palace: ['#ffb3cf', '#c9a2ff', '#ffe066'],
};
const zoneOf = (x: number, z: number): ZoneId => (Object.keys(ZONES) as ZoneId[]).reduce((a, b) =>
  Math.hypot(ZONES[a].x - x, ZONES[a].z - z) <= Math.hypot(ZONES[b].x - x, ZONES[b].z - z) ? a : b);

/**
 * The flowers, deterministic: in drifts (where a slow noise is high) and thicker in the band by the ways; FLOWERS.full of
 * them, the first FLOWERS.base spread as evenly over the land as the rest (the magic adds to every drift, not a new one).
 */
export function placeFlowers(blocked: readonly Collider[] = colliders, seed = 61): Bloom[] {
  const rnd = mulberry32(seed), out: Bloom[] = [];
  for (let tries = 0; out.length < FLOWERS.full && tries < FLOWERS.full * 60; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 4), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const drift = vnoise(x * 0.11 + 7, z * 0.11 - 3), d = pathDist(x, z);
    const byWay = d > FLOWER_BAND[0] && d < FLOWER_BAND[1];
    // in a drift, or by a way (half of the tries there), or now and then alone
    if (!(drift > 0.62 || (byWay && rnd() < 0.5) || rnd() < 0.04)) continue;
    if (!groundFree(x, z, blocked)) continue;
    const kinds = ZONE_FLOWERS[zoneOf(x, z)];
    out.push({ x, z, s: 0.8 + rnd() * 0.5, rot: rnd() * 6.28, colour: kinds[Math.floor(rnd() * kinds.length)] });
  }
  return out;
}

/** The clusters of sprinkles, deterministic: in the band along the ways' edges, a few by the market's stalls. */
export function placeSprinkles(blocked: readonly Collider[] = colliders, seed = 67): Bloom[] {
  const rnd = mulberry32(seed), out: Bloom[] = [];
  for (let tries = 0; out.length < SPRINKLES && tries < SPRINKLES * 80; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 4), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const d = pathDist(x, z);
    if (d < SPRINKLE_BAND[0] || d > SPRINKLE_BAND[1] || !groundFree(x, z, blocked)) continue;
    out.push({ x, z, s: 0.8 + rnd() * 0.4, rot: rnd() * 6.28, colour: '#ffffff' });
  }
  return out;
}

/**
 * A candy flower, 0.3 m tall and 0.36 m across (drawn FLOWER_SIZE larger), standing on y 0: a green stem with a leaf, five
 * marshmallow petals (white: the instance's colour tints them) round a yellow gumdrop middle facing up. The head is big for
 * the stem: from the usual camera a small one read as a bare stalk (the first pictures, 2026-12-06).
 */
export function flowerGeometry(): THREE.BufferGeometry {
  const green = '#5fb84a', h = 0.22, bits: Bit[] = [
    { geo: new THREE.CylinderGeometry(0.014, 0.018, h, 4).translate(0, h / 2, 0), colour: green },
    { geo: new THREE.OctahedronGeometry(0.06, 0).scale(1, 0.25, 0.5).translate(0.05, 0.08, 0), colour: green },
    { geo: new THREE.IcosahedronGeometry(0.05, 0).scale(1, 0.7, 1).translate(0, h + 0.015, 0), colour: '#ffd84a' },
  ];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    bits.push({ geo: new THREE.OctahedronGeometry(0.075, 0).scale(1, 0.35, 1.4).translate(0, 0, 0.09).rotateY(a).translate(0, h, 0), colour: '#ffffff' });
  }
  return shape(bits);
}

const SPRINKLE_COLOURS = ['#ff4d6d', '#ffe066', '#7bd36a', '#4fc3f7', '#d67bff', '#ff9f43', '#ffffff'];
/** A cluster of sprinkles, 0.4 m across, lying on y 0: five open sticks (no ends: too small to see) every way in rainbow colours and two round dragees. */
export function sprinklesGeometry(): THREE.BufferGeometry {
  const rnd = mulberry32(71), bits: Bit[] = [];
  for (let k = 0; k < 5; k++) {
    const g = new THREE.CylinderGeometry(0.016, 0.016, 0.11, 4, 1, true).rotateZ(Math.PI / 2).rotateY(rnd() * Math.PI)
      .translate((rnd() - 0.5) * 0.36, 0.016, (rnd() - 0.5) * 0.36);
    bits.push({ geo: g, colour: SPRINKLE_COLOURS[k % SPRINKLE_COLOURS.length] });
  }
  for (let k = 0; k < 2; k++) {
    bits.push({ geo: new THREE.OctahedronGeometry(0.032, 0).translate((rnd() - 0.5) * 0.3, 0.028, (rnd() - 0.5) * 0.3), colour: k ? '#ff8fb1' : '#a8e4ff' });
  }
  return shape(bits);
}

/** The life on the ground in the scene: its two meshes, and the magic's growth of the flowers (`alive` of ./magic.ts, 0-1). */
export interface SweetLife {
  readonly flowers: THREE.InstancedMesh;
  readonly sprinkles: THREE.InstancedMesh;
  grow(alive: number): void;
}

function lay(scene: THREE.Scene, name: string, geo: THREE.BufferGeometry, puts: readonly Bloom[], size: number, tint: boolean): THREE.InstancedMesh {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true });
  material.name = name;
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, puts.length));
  mesh.name = name; mesh.count = puts.length;
  mesh.castShadow = false; mesh.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  puts.forEach((t, i) => {
    mesh.setMatrixAt(i, m.compose(p.set(t.x, height(t.x, t.z) - 0.02, t.z), q.setFromAxisAngle(up, t.rot), s.setScalar(t.s * size)));
    if (tint) mesh.setColorAt(i, c.set(t.colour));
  });
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return mesh;
}

/** The flowers and the sprinkles of the Sweet Land, built after everything with a collider (the characters, the secrets). */
export function buildSweetLife(scene: THREE.Scene, blocked: readonly Collider[] = colliders): SweetLife {
  const blooms = placeFlowers(blocked);
  const flowers = lay(scene, LIFE_MESHES[0], flowerGeometry(), blooms, FLOWER_SIZE, true);
  const sprinkles = lay(scene, LIFE_MESHES[1], sprinklesGeometry(), placeSprinkles(blocked), SPRINKLE_SIZE, false);
  const base = Math.min(FLOWERS.base, blooms.length);
  const grow = (k: number) => { flowers.count = base + Math.round((blooms.length - base) * THREE.MathUtils.clamp(k, 0, 1)); };
  grow(0);
  return { flowers, sprinkles, grow };
}

/**
 * The sugar grass (S4): mint tufts swaying in the wind, on the free ground (groundFree, as the flowers), thicker along the
 * edges of the ways; one InstancedMesh for the whole land (the meadow's grassTufts, range 'one'). Pale with the land.
 */
export const GRASS = 5000;
export const GRASS_LOOK: TuftLook = { base: '#57c49a', tip: '#d4fbe9', height: [0.18, 0.16], width: 0.04, hue: [0.42, 0.06], sat: 0.45, light: [0.72, 0.14], sway: 3.6 };
/** m off a way's middle line where the grass grows thickest (its edge), and the thickness there and elsewhere. */
export const GRASS_EDGE = 3, GRASS_THICK = { edge: 1, field: 0.6 };

export function buildSweetGrass(scene: THREE.Scene, blocked: readonly Collider[] = colliders): THREE.InstancedMesh | null {
  const [mesh] = grassTufts(scene, GRASS, {
    ground: height, radius: HALF - 4, seed: 73, look: GRASS_LOOK, range: 'one',
    skip: (x, z) => !groundFree(x, z, blocked),
    density: (x, z) => (pathDist(x, z) < GRASS_EDGE ? GRASS_THICK.edge : GRASS_THICK.field),
  });
  if (!mesh) return null;
  mesh.name = LIFE_MESHES[2];
  mesh.castShadow = false;
  return mesh;
}

/**
 * The sugar motes (S3): pink and golden specks of light round the heroine, as the first world's motes (the meadow's
 * `motes`: one Points, wrapped round her in its shader); MOTES.base with no magic, up to MOTES.full with all of it.
 * Not in Imbir's room.
 */
export const MOTES = { base: 300, full: 600 };
export const MOTES_LOOK: MotesLook = { color: [1, 0.72, 0.86], second: { color: [1, 0.86, 0.45], share: 0.4 }, size: [0.09, 0.09], height: [0.3, 4], seed: 71 };

/** The motes in the spring (WORLD-31 step 5): petals of the blossom. */
export const PETAL_LOOK: MotesLook = { ...SEASON_MOTES.spring!, color: '#ee5c98', second: { color: '#ffffff', share: 0.3 }, size: [0.22, 0.14], height: [0, 5], seed: 71 };

/** The motes in the autumn (WORLD-31 step 7): the confetti of the fair. */
export const CONFETTI_LOOK: MotesLook = { ...SEASON_MOTES.autumn!, color: '#ff4f8b', second: { color: '#ffc93c', share: 0.5 }, size: [0.15, 0.11], height: [0, 6], seed: 71 };

/** The motes in the winter (WORLD-31 step 4): flakes of powder falling slowly round her. */
export const POWDER_LOOK: MotesLook = { color: [1, 1, 1], size: [0.07, 0.07], height: [0, 9], night: 0, fall: 0.7, seed: 71 };

export interface SweetAir {
  readonly points: THREE.Points;
  /** Each frame before the picture: round the heroine at `at`, sized for the screen. */
  follow(at: THREE.Vector3, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void;
  /** 0..1 of the magic back: how many of them are drawn. */
  grow(alive: number): void;
}

export function buildSweetAir(scene: THREE.Scene): SweetAir {
  const before = new Set(scene.children);
  const look = season.now === 'winter' ? POWDER_LOOK : season.now === 'spring' ? PETAL_LOOK : season.now === 'autumn' ? CONFETTI_LOOK : MOTES_LOOK;
  const m = motes(scene, MOTES.base, MOTES.full / MOTES.base - 1, look);
  const points = scene.children.find((o): o is THREE.Points => o instanceof THREE.Points && !before.has(o))!;
  points.name = 'sweet-motes';
  return {
    points,
    follow: (at, renderer, camera) => {
      points.visible = !inRoom(at.x, at.z);
      m.uCenter.value.copy(at);
      m.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
    grow: (k) => { points.geometry.setDrawRange(0, MOTES.base + Math.round((MOTES.full - MOTES.base) * THREE.MathUtils.clamp(k, 0, 1))); },
  };
}

/**
 * The cotton-candy clouds (S2): the meadow's pack of clouds (one call, no shadow), high over the cream hills, slow on the
 * wind. With no magic they are pale like the land; the rubies bring their pink and a soft light from within.
 */
export const CLOUDS_MESH = 'sweet-clouds';
export const CLOUDS = { count: 16, radius: [25, 150], height: [32, 50], size: [1.6, 3], speed: [0.25, 0.55], wrap: 170, seed: 97 } as const;
/**
 * Their colour with no magic, with the rubies; the light from within (its colour and strength) with no magic, with the
 * rubies. Seen from below they are in their own shade: the light from within keeps them light, not grey (0.1 drew them
 * as grey smudges on the pale sky, pictures of 2026-12-06).
 */
export const CLOUD_COLOUR: readonly [string, string] = ['#f1edf1', '#ffe1ef'];
export const CLOUD_GLOW = { color: ['#f4f0f4', '#ffd3e6'], base: 0.6, full: 0.75 } as const;

export interface SweetClouds {
  mesh: THREE.InstancedMesh;
  /** Drift them on the wind. */
  update(dt: number): void;
  /** The magic's life (0..1): their pink and their light. */
  tint(k: number): void;
}

export function buildSweetClouds(scene: THREE.Scene): SweetClouds {
  const pack = cloudPack(scene, { ...CLOUDS, color: CLOUD_COLOUR[0], glow: CLOUD_GLOW.color[0], glowLevel: { base: CLOUD_GLOW.base, full: CLOUD_GLOW.full }, fog: true });
  pack.mesh.name = CLOUDS_MESH;
  pack.mesh.castShadow = false;
  const mat = pack.mesh.material as THREE.MeshStandardMaterial;
  const [c0, c1] = CLOUD_COLOUR.map((c) => new THREE.Color(c)), [g0, g1] = CLOUD_GLOW.color.map((c) => new THREE.Color(c));
  return {
    mesh: pack.mesh,
    update: pack.update,
    tint: (k) => {
      const a = THREE.MathUtils.clamp(k, 0, 1);
      mat.color.copy(c0).lerp(c1, a);
      mat.emissive.copy(g0).lerp(g1, a);
      mat.emissiveIntensity = CLOUD_GLOW.base + (CLOUD_GLOW.full - CLOUD_GLOW.base) * a;
    },
  };
}
