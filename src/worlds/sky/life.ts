import * as THREE from 'three';
import { instancedPack, type Placement } from '../../core/instancing';
import { fbm, mulberry32, vnoise } from '../../core/util';
import { TUFT, cloudGeometry, driftSpots, motes, tuftParts, type MotesLook, type TuftLook } from '../../game/meadow/meadow';
import { flowerGeometry } from '../../game/meadow/creatures';
import { COLLECT, DAILY_PLACES } from './collect';
import { TASK_SPOTS, TASK_SPOT_CLEAR } from './creatures';
import { PIP_PLACE, SIGN_POST } from './en-places';
import { APART, EASEL, ISLANDS, MYSTERY_SPOTS, RAIL, SCALE, leapKeepPlaces } from './layout';
import { TASK_CLEAR } from './scenery';
import { colliders, height, islandAt, pathDist, type Collider } from './terrain';
import { mat } from '../../core/style';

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
    ...leapKeepPlaces(),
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
export const GRASS = 5000;
/**
 * The tufts' look: low (0.12-0.26 m), a soft green seen on the lilac-green tops - not lime: lime blades 0.2-0.38 m looked
 * tall and sharp beside the first world's grass in the same camera, and pale ones near the ground's own colour left the
 * islands bare (pictures of 2026-12-06); this green is half way between the two.
 */
export const GRASS_LOOK: TuftLook = { base: '#8cc77c', tip: '#e0f3bc', height: [0.12, 0.14], width: 0.035, hue: [0.25, 0.07], sat: 0.24, light: [0.8, 0.12], sway: 5.5 };
/** The grass of the autumn (WORLD-31): gone gold - straw to ochre, the same tufts. */
export const AUTUMN_GRASS: Pick<TuftLook, 'base' | 'tip' | 'hue' | 'sat' | 'light'> = { base: '#c4a050', tip: '#f2dc9c', hue: [0.1, 0.04], sat: 0.45, light: [0.72, 0.12] };
/** The grass of the spring (WORLD-31): fresh, greener and lighter than the summer's, the same tufts. */
export const SPRING_GRASS: Pick<TuftLook, 'base' | 'tip' | 'hue' | 'sat' | 'light'> = { base: '#7fd06a', tip: '#eaffc4', hue: [0.27, 0.06], sat: 0.36, light: [0.8, 0.12] };
/** The tufts' sizes: the smallest and how much larger one may be. */
export const GRASS_SIZE: readonly [number, number] = [0.6, 0.6];
/** m off a way's middle line: the band by its edge, and the thickness there and elsewhere - the same, as in a field. */
export const GRASS_EDGE = 3.5, GRASS_THICK = { edge: 0.6, field: 0.6 };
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
      items.push({ x, z, s: GRASS_SIZE[0] + rnd() * GRASS_SIZE[1], rot: rnd() * 6.28 }); got++;
    }
  }
  return items;
}

/** `look` - the grass gone gold in the autumn (AUTUMN_GRASS), fresh in the spring (SPRING_GRASS): the tints, the same tufts. */
export function buildSkyGrass(scene: THREE.Scene, blocked: readonly Collider[] = colliders, look: 'spring' | 'autumn' | null = null): THREE.InstancedMesh | null {
  const L = { ...TUFT, ...GRASS_LOOK, ...(look === 'autumn' ? AUTUMN_GRASS : look === 'spring' ? SPRING_GRASS : {}) }, rnd = mulberry32(80);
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

/**
 * `look`: the motes of a season instead (src/game/meadow/meadow.ts SEASON_MOTES: the winter's snowflakes) - as many,
 * times its `dense`, and as many more with the magic.
 */
export function buildSkyAir(scene: THREE.Scene, look: MotesLook = AIR_LOOK): SkyAir {
  const before = new Set(scene.children);
  const m = motes(scene, AIR.base, AIR.full / AIR.base - 1, look);
  const dense = look.dense ?? 1, base = Math.round(AIR.base * dense), full = base + Math.round(base * (AIR.full / AIR.base - 1));
  const points = scene.children.find((o): o is THREE.Points => o instanceof THREE.Points && !before.has(o))!;
  points.name = 'sky-air';
  return {
    points,
    follow: (at, renderer, camera) => {
      m.uCenter.value.copy(at);
      m.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
    grow: (k) => { points.geometry.setDrawRange(0, base + Math.round((full - base) * THREE.MathUtils.clamp(k, 0, 1))); },
  };
}

/**
 * The clouds of the sky (K2): one InstancedMesh of the meadow's cloud (cloudGeometry), three kinds - low ones drifting
 * with the wind between the rows of islands, under the bridges' decks and over the sea of clouds; high ones over
 * everything; and the far cloud mountains round the map, standing still in the haze. The wind blows along +x; a low
 * cloud keeps to its lane (off every row of islands, where the bridges run along x), so drifting it never passes
 * through an island's rock. The magic lights them a little from within.
 */
export const CLOUDS_MESH = 'sky-clouds';
/** m: a cloud at scale 1 reaches this far up from its middle (cloudGeometry: about 3 m high, flat at -0.9). */
export const CLOUD_TOP = 2.4;
/** m: a low cloud keeps this far from a row of islands (its middle line along x); the rows lie at z = -APART, 0, APART. */
export const ROW_CLEAR = 28;
/** m: the top of a low cloud stays this far under the lowest deck (the far islet's top, -1). */
export const UNDER_DECK = 4;
export const CLOUDS = {
  low: { count: 12, y: [-18, -10], size: [1, 1.6], speed: [0.7, 1.3] },
  high: { count: 10, y: [34, 52], size: [1.6, 3], speed: [0.4, 0.8] },
  hills: { count: 8, y: [-16, -4], size: [6, 9], radius: [240, 300] },
  /** ±m along x where a drifting cloud wraps round; the lanes and the high clouds reach this far along z. */
  wrap: 220, reach: 170, seed: 89,
} as const;
/** The light from within: no magic, full magic. */
export const CLOUD_GLOW = { base: 0.12, full: 0.38, color: '#ffe9cf' } as const;

export interface SkyCloud { pos: THREE.Vector3; scale: number; yaw: number; speed: number; kind: 'low' | 'high' | 'hills' }

const ROWS = () => [-APART * SCALE, 0, APART * SCALE];
/** Whether a low cloud's lane (z) keeps off every row of islands. */
export const laneFree = (z: number) => ROWS().every((r) => Math.abs(z - r) > ROW_CLEAR);

/** Where the clouds are at the start (seeded): the low ones in free lanes, the high ones anywhere, the hills on a far ring. */
export function placeSkyClouds(): SkyCloud[] {
  const rnd = mulberry32(CLOUDS.seed), o = CLOUDS;
  const span = (r: readonly [number, number]) => r[0] + rnd() * (r[1] - r[0]);
  const all: SkyCloud[] = [];
  for (let k = 0; k < o.low.count;) {
    const z = (rnd() * 2 - 1) * o.reach;
    if (!laneFree(z)) continue;
    all.push({ pos: new THREE.Vector3((rnd() * 2 - 1) * o.wrap, span(o.low.y), z), scale: span(o.low.size), yaw: rnd() * 0.6 - 0.3, speed: span(o.low.speed), kind: 'low' });
    k++;
  }
  for (let k = 0; k < o.high.count; k++) {
    all.push({ pos: new THREE.Vector3((rnd() * 2 - 1) * o.wrap, span(o.high.y), (rnd() * 2 - 1) * o.reach), scale: span(o.high.size), yaw: rnd() * 0.6 - 0.3, speed: span(o.high.speed), kind: 'high' });
  }
  for (let k = 0; k < o.hills.count; k++) {
    const a = (k + rnd() * 0.6) / o.hills.count * Math.PI * 2, r = span(o.hills.radius);
    all.push({ pos: new THREE.Vector3(Math.cos(a) * r, span(o.hills.y), Math.sin(a) * r), scale: span(o.hills.size), yaw: a + Math.PI / 2, speed: 0, kind: 'hills' });
  }
  return all;
}

export interface SkyClouds {
  mesh: THREE.InstancedMesh;
  /** Drift them with the wind. */
  update(dt: number): void;
  /** The magic (0..1): their light from within. */
  glow(k: number): void;
}

/** The clouds in one call, no shadow, in the haze. */
export function buildSkyClouds(scene: THREE.Scene): SkyClouds {
  const all = placeSkyClouds();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: CLOUD_GLOW.color, emissiveIntensity: CLOUD_GLOW.base, roughness: 1 });
  mat.name = 'sky-clouds';
  const mesh = new THREE.InstancedMesh(cloudGeometry(), mat, all.length);
  mesh.name = CLOUDS_MESH; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const put = () => {
    all.forEach((c, i) => mesh.setMatrixAt(i, m.compose(c.pos, q.setFromAxisAngle(up, c.yaw), s.set(c.scale, c.scale * 0.9, c.scale))));
    mesh.instanceMatrix.needsUpdate = true;
  };
  put();
  scene.add(mesh);
  return {
    mesh,
    update: (dt) => {
      for (const c of all) if (c.speed) { c.pos.x += c.speed * dt; if (c.pos.x > CLOUDS.wrap) c.pos.x -= 2 * CLOUDS.wrap; }
      put();
    },
    glow: (k) => { mat.emissiveIntensity = CLOUD_GLOW.base + (CLOUD_GLOW.full - CLOUD_GLOW.base) * THREE.MathUtils.clamp(k, 0, 1); },
  };
}

/**
 * The pebbles and the little star-crystals (K7): along the ways' edges and the islands' rails, one InstancedMesh of one
 * faceted shape for both - flattened a pebble, stretched a crystal -, each copy its own tint (pale lilac and grey stones,
 * violet, blue and gold crystals). Off the ways, the colliders, the tasks and the finds. No shadow.
 */
export const STONES = { count: 600, crystals: 0.3, seed: 101 } as const;
export const STONES_MESH = 'sky-stones';
/** m off a way's middle line: the band of its edge; m inside an island's rail: the band along it. */
export const STONE_EDGE: readonly [number, number] = [1.5, 2.6];
export const STONE_RAIL: readonly [number, number] = [0.3, 1.4];
export const PEBBLE_TINTS = ['#d9d0e3', '#c8bfd6', '#e6e1ea', '#bfb6cc'] as const;
export const CRYSTAL_TINTS = ['#c9a8ff', '#a8c8ff', '#ffe08a', '#f2c4ff'] as const;

export interface SkyStone { x: number; y: number; z: number; crystal: boolean; size: number; yaw: number; tilt: number; tint: string }

/** Whether a stone may lie at (x, z): on an island inside its rail, off the colliders and the places kept clear, by a way's edge or along the rail. */
export function stoneSpot(x: number, z: number, blocked: readonly Collider[] = colliders): boolean {
  const on = islandAt(x, z);
  if (!on) return false;
  const i = ISLANDS[on], inside = i.r - RAIL - Math.hypot(x - i.x, z - i.z), way = pathDist(x, z);
  if (inside < STONE_RAIL[0] || way < STONE_EDGE[0]) return false;
  if (!(way <= STONE_EDGE[1] || inside <= STONE_RAIL[1])) return false;
  if (blocked.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + COLLIDER_CLEAR)) return false;
  return !keepPlaces().some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
}

/** Where the stones lie (seeded), island by island as many as its rim's share. */
export function placeSkyStones(blocked: readonly Collider[] = colliders): SkyStone[] {
  const rnd = mulberry32(STONES.seed), isles = Object.values(ISLANDS), round = isles.reduce((n, i) => n + i.r, 0);
  const all: SkyStone[] = [];
  for (const i of isles) {
    const want = Math.round((STONES.count * i.r) / round);
    for (let got = 0, tries = 0; got < want && tries < want * 40; tries++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * i.r, x = i.x + Math.cos(a) * r, z = i.z + Math.sin(a) * r;
      if (!stoneSpot(x, z, blocked)) continue;
      const crystal = rnd() < STONES.crystals, tints = crystal ? CRYSTAL_TINTS : PEBBLE_TINTS;
      all.push({ x, y: height(x, z), z, crystal, size: crystal ? 0.07 + rnd() * 0.06 : 0.08 + rnd() * 0.12, yaw: rnd() * 6.28, tilt: (rnd() - 0.5) * 0.5, tint: tints[Math.floor(rnd() * tints.length)] });
      got++;
    }
  }
  return all;
}

/** The stones in one call: an octahedron of the stone's look, flattened for a pebble, stretched for a crystal. */
export function buildSkyStones(scene: THREE.Scene, blocked: readonly Collider[] = colliders): THREE.InstancedMesh {
  const all = placeSkyStones(blocked);
  const material = mat.own('stone', '#ffffff');
  material.name = STONES_MESH;
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), material, Math.max(1, all.length));
  mesh.name = STONES_MESH; mesh.castShadow = false; mesh.receiveShadow = false; mesh.count = all.length;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  all.forEach((t, k) => {
    // a pebble lies half in the ground, flat; a crystal stands up out of it, a little leaning
    if (t.crystal) { s.set(t.size * 0.45, t.size * 1.6, t.size * 0.45); p.set(t.x, t.y + t.size * 0.9, t.z); }
    else { s.set(t.size, t.size * 0.45, t.size * 0.8); p.set(t.x, t.y + t.size * 0.1, t.z); }
    mesh.setMatrixAt(k, m.compose(p, q.setFromEuler(e.set(t.tilt, t.yaw, t.tilt * 0.5)), s));
    mesh.setColorAt(k, c.set(t.tint));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return mesh;
}

/**
 * The drifts of flowers (K4, the lead's word of 2026-12-06): as the first world's drifts (the meadow's driftSpots and its
 * flower), island by island on free ground, in the sky's colours - white clover, dandelions, lilac, pale blue, pink. The
 * magic grows more of them (`grow`): the first FLOWERS.base always, all FLOWERS.full with all of it. One InstancedMesh,
 * lit (the first world's flower glows unlit; here a white petal would rise over the bloom's threshold), no shadow.
 */
/**
 * `base`/`full` - the patches with no magic and with all of it; each patch is `clump` flowers of one colour within `spread` m
 * (one flower alone was a thin stem nobody saw - pictures of 2026-12-06; the first world's drifts read as patches of colour).
 */
export const FLOWERS = { base: 220, full: 440, clump: [4, 7], spread: 0.55, seed: 103, size: 0.95 } as const;
export const FLOWERS_MESH = 'sky-flowers';
export const FLOWER_TINTS = ['#ffffff', '#fff2a8', '#e2d4ff', '#cfe4ff', '#ffd6e6'] as const;
/** The drifts: how large the patches are and how much of the ground they take (the meadow's inDrift). */
export const FLOWER_DRIFT = { scale: 0.16, edge: 0.48 } as const;

/**
 * The meadow's flower, made for a camera low over the ground: a shorter stem and a larger head, and every flower leans by
 * `tilt` its own way, so the heads show their faces - the meadow's flat heads on tall stems were seen edge-on, as stems
 * only (pictures of 2026-12-06). `stem` - the height kept, `head` - how much wider the petals grow.
 */
export const FLOWER_HEAD = { stem: 0.7, head: 1.8, tilt: 0.55 } as const;
export function skyFlowerGeometry(): THREE.BufferGeometry {
  const geo = flowerGeometry(), pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < pos.count; k++) {
    const top = pos.getY(k) > 0.3 ? FLOWER_HEAD.head : 1;
    pos.setXYZ(k, pos.getX(k) * top, pos.getY(k) * FLOWER_HEAD.stem, pos.getZ(k) * top);
  }
  pos.needsUpdate = true;
  return geo;
}

export interface SkyFlower { x: number; y: number; z: number; s: number; rot: number; tint: string }

/** Where the flowers grow (seeded): patches island by island as many as its free ground's share, shuffled patch by patch, so the first patches spread over all. */
export function placeSkyFlowers(blocked: readonly Collider[] = colliders): SkyFlower[][] {
  const rnd = mulberry32(FLOWERS.seed), isles = Object.values(ISLANDS), area = isles.reduce((n, i) => n + i.r * i.r, 0);
  const patches: { key: number; flowers: SkyFlower[] }[] = [];
  for (const i of isles) {
    const want = Math.round((FLOWERS.full * i.r * i.r) / area);
    const spots = driftSpots(want, { radius: i.r, center: { x: i.x, z: i.z }, skip: (x, z) => !groundFree(x, z, blocked), ...FLOWER_DRIFT, offset: [i.x * 0.1, i.z * 0.1] }, rnd);
    for (const p of spots) {
      const tint = FLOWER_TINTS[Math.floor(rnd() * FLOWER_TINTS.length)], n = FLOWERS.clump[0] + Math.floor(rnd() * (FLOWERS.clump[1] - FLOWERS.clump[0] + 1));
      const flowers: SkyFlower[] = [];
      for (let k = 0; k < n; k++) {
        const a = rnd() * 6.28, r = k === 0 ? 0 : Math.sqrt(rnd()) * FLOWERS.spread, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (k > 0 && !groundFree(x, z, blocked)) continue;
        flowers.push({ x, y: height(x, z), z, s: (0.75 + rnd() * 0.5) * FLOWERS.size, rot: rnd() * 6.28, tint });
      }
      patches.push({ key: rnd(), flowers });
    }
  }
  return patches.sort((a, b) => a.key - b.key).map((p) => p.flowers);
}

export interface SkyFlowers {
  mesh: THREE.InstancedMesh;
  /** The magic (0..1): how many of them show. */
  grow(k: number): void;
}

export function buildSkyFlowers(scene: THREE.Scene, blocked: readonly Collider[] = colliders): SkyFlowers {
  const patches = placeSkyFlowers(blocked), all = patches.flat();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  material.name = FLOWERS_MESH;
  // the meadow's flower is drawn unlit and has no normals: this one is lit from above, as the grass - a flat petal's own
  // normal turned half of the heads dark from the camera
  const geo = skyFlowerGeometry(), n = geo.getAttribute('position').count;
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, all.length));
  mesh.name = FLOWERS_MESH; mesh.castShadow = false; mesh.receiveShadow = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  all.forEach((f, k) => {
    mesh.setMatrixAt(k, m.compose(p.set(f.x, f.y - 0.02, f.z), q.setFromEuler(e.set(FLOWER_HEAD.tilt, f.rot, 0, 'YXZ')), sc.setScalar(f.s)));
    mesh.setColorAt(k, c.set(f.tint));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  const base = patches.slice(0, FLOWERS.base).reduce((n, p) => n + p.length, 0);
  mesh.count = base;
  scene.add(mesh);
  return { mesh, grow: (k) => { mesh.count = base + Math.round((all.length - base) * THREE.MathUtils.clamp(k, 0, 1)); } };
}
