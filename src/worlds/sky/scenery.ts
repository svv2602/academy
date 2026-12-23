import * as THREE from 'three';
import { mulberry32 } from '../../core/util';
import { COLLECT, DAILY_PLACES } from './collect';
import { BRIDGES, BRIDGE_W, CASTLE, CLOCK_AT, CLOUD_GAP, EASEL, HALF, ISLANDS, LANDMARKS, MILL, MILLS, MYSTERY_ROCK, MYSTERY_ROCKS, LEAP, NOOK_ENDS, leapKeepPlaces, OBSERVATORY, RAIL, ROUTE, SHIP, SHRINE, TREE_ARCH, WINDS_AT, ZONES, type Island, type Place, type ZoneId } from './layout';
import { BUSH_WALL, bushHeart } from './hiding';
import { buildLandmarks, paint, paintMaterial, paintedAt, type Landmarks, type Part } from './landmarks';
import { SAIL_COLOURS, WINDMILL_COLOURS, bake, isBlades, type SkyFlora, type SkyProps } from './props';
import { instancedParts, type Cell, type Placement } from '../../core/instancing';
import { cloudSeaMaterial } from './cloud-sea';
import { deckMaterial, puffMaterial, smoothed } from './cloud-look';
import { CLOUD_SEA, SEA_REACH, colliders, height, inCloudGap, lineDist, pathDist, railSeat } from './terrain';

/**
 * The Sky Islands of the grey build in simple shapes at their real sizes (WORLD-12): every island a rock turned upside
 * down under a grassy top in the accent of docs/worlds/world-5.md, a ring of puffy cloud rails on its edge (the edge is
 * closed: the customer's decision 1 a), white cloud bridges between them, the sea of clouds far below. The castle white
 * and blue, the dragon island's rock green and gold, the windmills orange-sailed, the far islet's violet flowers; the
 * observatory and the airship are ./landmarks.ts. Every kind of scattered thing is one instanced mesh. Models replace
 * them once the customer has accepted the grey build: since step 6b the windmills are the CC0 Tower Windmill
 * (./props.ts), its blades their turning sails; without the models (the unit tests build the islands so, for their
 * colliders) the grey build's shapes stand in.
 */

/**
 * The lines of sight of the route (WORLD-10): from every target to the landmark of the next one nothing tall stands
 * within SIGHT m - the landmark of the next target is seen from each (tools/sky-grey.mjs measures it).
 */
export const SIGHT = 3.2;
export const SIGHT_SHORT = 8;
export const sightLines = (): Place[][] => ROUTE.slice(1).map((b, i) => {
  const from = ZONES[ROUTE[i]], to = LANDMARKS[b], d = Math.hypot(to.x - from.x, to.z - from.z) || 1, k = Math.max(0, d - SIGHT_SHORT) / d;
  return [from, { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k }];
});

/** A placed thing: where, how big, turned how. */
export interface Put { x: number; z: number; s: number; rot?: number }

/** m: the step of the cloud puffs of a rail along an island's edge. */
export const RAIL_STEP = 1.4;
/** m: the bridges' gap in an island's rail: the deck's half width and a puff. */
const GAP = BRIDGE_W / 2 + 0.6;

const islandList = Object.entries(ISLANDS) as [ZoneId, Island][];

/**
 * The leaves of the islands' trees, each tree one (the customer's word of 2026-12-07, «да, лес и небо»): the kit's leaves
 * greyed and tinted - pink, lilac, white and pale gold blossom, the colours of the islands (docs/worlds/world-5.md). The
 * texture's greys are dark: the tint lifts them (still under the bloom's threshold, src/core/renderer.ts).
 */
export const BLOSSOM = ['#ffb9d6', '#d4bcff', '#fff0f7', '#ffe39a'] as const;
const BLOSSOM_LIFT = 1.75, BARK = '#e6d6c4', BUSH_TINT = '#e8f6d6';
/**
 * The leaves of the autumn (WORLD-31, docs/worlds/seasons.md «Облик по местам»: rusty crowns): the same trees in orange,
 * copper, gold and red, each tree its own by its place in the list as the blossom; lifted less - they are darker.
 */
export const AUTUMN_CROWNS = ['#ff9b4a', '#e2683a', '#ffc455', '#d2503c'] as const;
const AUTUMN_LIFT = 1.45;
/**
 * The crowns of the spring (WORLD-31): pink and pink-white blossom, two of the five trees in young leaves - not the
 * summer's white and lilac crowns, which under the pale spring sky read as frost (the lead's pictures of 2026-12-13).
 */
export const SPRING_CROWNS = ['#ffa6c6', '#b2e27a', '#ffc6da', '#ff92bc', '#9fd872'] as const;
/**
 * The bushes' tint in the autumn: their texture's green leaves and lilac flowers times this warm one - olive leaves and
 * rusty flowers (the lead's pictures of 2026-12-13: the lilac stayed in the autumn).
 */
export const AUTUMN_BUSH = '#ffb47a';
/** The trees and the bushes of the islands drawn by the kit's textured models: a pack a kind and a part, no cells. */
function blossomTrees(scene: THREE.Scene, flora: SkyFlora, trees: readonly Put[], bushes: readonly Put[], autumn = false, spring = false) {
  const crowns: readonly string[] = autumn ? AUTUMN_CROWNS : spring ? SPRING_CROWNS : BLOSSOM, lift = autumn ? AUTUMN_LIFT : BLOSSOM_LIFT;
  const put = (t: Put): Placement => ({ x: t.x, z: t.z, s: t.s, rot: t.rot ?? 0 });
  const tinted = (cells: Cell[], colour: (j: number) => THREE.Color) => { for (const c of cells) c.idx.forEach((j, n) => c.mesh.setColorAt(n, colour(j))); };
  const jitter = (j: number, hex: string, lift: number) => { const r = mulberry32(700 + j); return new THREE.Color(hex).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.08).multiplyScalar(lift); };
  flora.trees.forEach((parts, k) => {
    const mine = trees.filter((_, i) => i % flora.trees.length === k), at = mine.map(put);
    const n0 = trees.indexOf(mine[0]);
    tinted(instancedParts(scene, height, parts.filter((p) => !p.cutout), at, 0.004, true, 'one'), (j) => jitter(n0 + j, BARK, 1));
    // the blossom of each tree its own of BLOSSOM, by its place in the list (the same tree, the same colour)
    tinted(instancedParts(scene, height, parts.filter((p) => p.cutout), at, 0.004, true, 'one', 0), (j) => jitter(j, crowns[(trees.indexOf(mine[j]) * 3 + k) % crowns.length], lift));
  });
  flora.bushes.forEach((parts, k) => {
    const at = bushes.filter((_, i) => i % flora.bushes.length === k).map(put);
    tinted(instancedParts(scene, height, parts, at, 0.03, true, 'one', 0.6), (j) => jitter(j, autumn ? AUTUMN_BUSH : BUSH_TINT, 1.15));
  });
}

/**
 * The cloud bushes the mysterious stars hide behind (MYSTERY_ROCKS), drawn by the kit's flowering bush round a solid heart
 * (./hiding.ts bushHeart): the bush (1.1 m high, ./props.ts SKY_BUSHES) stretched to BIG_BUSH (width, height in m) - the
 * size of the faceted bush they were (its widest 0.84 w, its top 1.01 h), so no more of the view is taken. One pack a
 * part, like the islands' bushes.
 */
export const BIG_BUSH = { w: 2 * 0.84 * MYSTERY_ROCK.w, h: (0.45 + 0.56) * MYSTERY_ROCK.h } as const;
/** The heart in the shade of the leaves round it. */
export const BIG_BUSH_HEART = '#86b273';
/** The heart in the autumn: the olive of the leaves round it (AUTUMN_BUSH over their green). */
export const AUTUMN_BUSH_HEART = '#a0a05a';
function bigBushes(scene: THREE.Scene, flora: SkyFlora, big: readonly Put[], autumn = false) {
  const parts = flora.bushes[0], box = new THREE.Box3();
  for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!); }
  const kx = BIG_BUSH.w / Math.max(box.max.x - box.min.x, box.max.z - box.min.z), ky = BIG_BUSH.h / (box.max.y - box.min.y);
  const stretched = parts.map((p) => ({ ...p, geo: p.geo.clone().scale(kx, ky, kx) }));
  const at = big.map((t): Placement => ({ x: t.x, z: t.z, s: 1, rot: t.rot ?? 0 }));
  const cells = instancedParts(scene, height, stretched, at, 0.01, true, 'one', 0.6);
  for (const c of cells) c.idx.forEach((j, n) => c.mesh.setColorAt(n, new THREE.Color(autumn ? AUTUMN_BUSH : BUSH_TINT).offsetHSL((mulberry32(900 + j)() - 0.5) * 0.03, 0, 0).multiplyScalar(1.15)));
}

/** Where a bridge meets the edge of the island `id`: the points of its middle line on that edge. */
function bridgeEnds(id: ZoneId): Place[] {
  return BRIDGES.flatMap(([a, b]) => {
    if (a !== id && b !== id) return [];
    const me = ISLANDS[id], other = ISLANDS[a === id ? b : a], d = Math.hypot(other.x - me.x, other.z - me.z);
    return [{ x: me.x + ((other.x - me.x) / d) * me.r, z: me.z + ((other.z - me.z) / d) * me.r }];
  });
}

/** m: a puff of the rails, before its scale: its radius across, its half height, its middle over the ground (`instances` y). */
export const PUFF = { r: 0.75 * 1.3, half: 0.75 * 0.8, lift: 0.4 } as const;
/**
 * The top of the rail of clouds at (x, z): the highest puff over it (each an ellipsoid of PUFF by its scale), null - no
 * puff there. Where she sits on a ledge (src/game/perch.ts, terrain.ts railSeat).
 */
export function railTop(puts: readonly Put[], x: number, z: number): number | null {
  let best: number | null = null;
  for (const p of puts) {
    const d = Math.hypot(p.x - x, p.z - z) / (PUFF.r * p.s);
    if (d >= 1) continue;
    const top = height(p.x, p.z) + PUFF.lift * p.s + PUFF.half * p.s * Math.sqrt(1 - d * d);
    if (best === null || top > best) best = top;
  }
  return best;
}

/** The cloud rails: puffs on every island's edge, but where a bridge comes in; and along both sides of every bridge. */
export function placeRails(seed = 31): Put[] {
  const rnd = mulberry32(seed), out: Put[] = [];
  for (const [id, i] of islandList) {
    // (the ways to the nooks of the secrets, layout.ts NOOK_WAYS, come in through a gap too)
    const ends = [...bridgeEnds(id), ...NOOK_ENDS, LEAP.E], n = Math.round((2 * Math.PI * i.r) / RAIL_STEP);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = i.x + Math.sin(a) * (i.r - 0.3), z = i.z + Math.cos(a) * (i.r - 0.3);
      if (ends.some((e) => Math.hypot(e.x - x, e.z - z) < GAP)) continue;
      out.push({ x, z, s: 0.9 + rnd() * 0.4, rot: rnd() * 6.28 });
    }
  }
  for (const [ka, kb] of BRIDGES) {
    const a = ISLANDS[ka], b = ISLANDS[kb], len = Math.hypot(b.x - a.x, b.z - a.z), ax = (b.x - a.x) / len, az = (b.z - a.z) / len;
    for (let t = a.r; t <= len - b.r; t += RAIL_STEP) for (const side of [-1, 1]) {
      const w = side * (BRIDGE_W / 2 + 0.2), x = a.x + ax * t - az * w, z = a.z + az * t + ax * w;
      if (inCloudGap(x, z)) continue;      // the gap has no rail: the clouds of the cloud bridge hang there
      out.push({ x: a.x + ax * t - az * w, z: a.z + az * t + ax * w, s: 0.7 + rnd() * 0.3, rot: rnd() * 6.28 });
    }
  }
  return out;
}

/** m: what scattered trees keep clear of: the middles of the islands, the castle, the observatory, the mills, the arch, the easel, the finds. */
const KEEP_OFF = 6;
/**
 * m: the places of the tasks in the world the trees keep clear of - the farthest corner of each one's footprint from its
 * place (src/game/worldtasks/blockers.ts inTask, at every level: the gears' row is widest) and a margin. A tree stood on
 * Mertsal's clock and on Veterok's map of the winds (2026-12-04).
 */
export const TASK_CLEAR = [{ ...CLOCK_AT, r: 7.2 }, { ...WINDS_AT, r: 4 }] as const;

/** The trees and bushes of the islands, deterministic: away from the bridges, the edges, the lines of sight and each other. */
export function placeTrees(seed = 17): { trees: Put[]; bushes: Put[] } {
  const rnd = mulberry32(seed), sights = sightLines();
  const things: (Place & { r: number })[] = [
    { x: CASTLE.x, z: CASTLE.z, r: CASTLE.r + 3 }, { x: OBSERVATORY.x, z: OBSERVATORY.z, r: OBSERVATORY.r + 4 }, { x: SHRINE.x, z: SHRINE.z, r: 4 },
    ...MILLS.map((m) => ({ x: m.x, z: m.z, r: MILL.wingR + 1 })), { x: TREE_ARCH.x, z: TREE_ARCH.z, r: 5 }, { x: LANDMARKS.dragon.x, z: LANDMARKS.dragon.z, r: 5 },
    // the easel and where she stands to look at it (PLAY-29); the finds and the places of the find of the day (none hidden)
    { x: EASEL.x, z: EASEL.z, r: 4 }, ...[...COLLECT.items, ...DAILY_PLACES].map((f) => ({ x: f.x, z: f.z, r: 2.5 })),
  ];
  const clear = (x: number, z: number, i: Island) => pathDist(x, z) > 3.5 && Math.hypot(x - i.x, z - i.z) < i.r - RAIL - 1.5
    && Math.hypot(x - i.x, z - i.z) > KEEP_OFF && sights.every((l) => lineDist(l, x, z) > SIGHT) && things.every((t) => Math.hypot(t.x - x, t.z - z) > t.r);
  const scatter = (perM2: number, gap: number, s0: number, ds: number) => {
    const out: Put[] = [];
    for (const [id, i] of islandList) {
      if (id === 'far') continue;    // the far islet has its flowers only
      const want = Math.round(Math.PI * i.r * i.r * perM2);
      for (let tries = 0, got = 0; got < want && tries < want * 40; tries++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * i.r, x = i.x + Math.cos(a) * r, z = i.z + Math.sin(a) * r;
        if (!clear(x, z, i) || out.some((t) => Math.hypot(t.x - x, t.z - z) < gap)) continue;
        out.push({ x, z, s: s0 + rnd() * ds, rot: rnd() * 6.28 }); got++;
      }
    }
    return out;
  };
  // the density per square metre stays the same whatever the stretch of the map; the budget's 20 trees and 30 bushes at most
  // a tree on the place of a task in the world is left out, after the scatter: the others stay where they were (the places
  // of the mysterious stars and the secrets are measured against them)
  // nor on the leap's deck or the way to it (left out after the scatter, too, so that the others stay where they were)
  const open = (t: Put) => leapKeepPlaces().every((p) => Math.hypot(t.x - p.x, t.z - p.z) > p.r);
  const trees = scatter(1 / 140, 4, 0.8, 0.5).slice(0, 20).filter((t) => TASK_CLEAR.every((p) => Math.hypot(t.x - p.x, t.z - p.z) > p.r) && open(t));
  return { trees, bushes: scatter(1 / 90, 2.2, 0.7, 0.5).slice(0, 30).filter(open) };
}

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });

/** One instanced mesh of `geo` at every `put`, standing on the ground; `y` lifts each. */
function instances(scene: THREE.Scene, name: string, geo: THREE.BufferGeometry, material: THREE.Material, puts: readonly Put[], y = 0, shadow = true, at = height) {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, puts.length));
  mesh.name = name; mesh.count = puts.length;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  puts.forEach((t, i) => mesh.setMatrixAt(i, m4.compose(p.set(t.x, at(t.x, t.z) + y * t.s, t.z), q.setFromAxisAngle(up, t.rot ?? 0), s.setScalar(t.s))));
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/** The accents of the islands (docs/worlds/world-5.md): the rock under each, and what grows on the top. */
const ROCK_DARK = '#8f84a8', CLOUD = '#ffffff';
/**
 * The rock under an island in layers (the customer's word of 2026-12-07): STRATA bands from the top down to its point,
 * each its own shade of the islands' lilac stone, their rims ragged - not one cone of one colour. As deep as the cone was.
 */
export const STRATA = ['#c3b7d3', '#a597bb', '#b9a9c9', '#9184a8', '#8a7ea2'] as const;
const ISLAND_SEED: Record<ZoneId, number> = { castle: 11, observatory: 23, dragon: 37, mills: 41, pier: 53, far: 67 };
export function islandStrata(i: Island, seed: number): Part[] {
  const rnd = mulberry32(seed), deep = i.r * 1.1, top = i.top - 0.15, out: Part[] = [];
  // the bands' heights: thin near the top, longer down to the point; the radius of the cone at a depth
  const cuts = [0, 0.14, 0.32, 0.52, 0.75, 1], at = (f: number) => i.r * 0.98 * (1 - f);
  for (let b = 0; b < STRATA.length; b++) {
    const f0 = cuts[b], f1 = cuts[b + 1], h = (f1 - f0) * deep;
    // open at both ends: a cap under the ground's relief (down to 0.4 m below the top) came through the grass - the
    // islands' tops were lilac stone wherever the ground dipped; the point closes the cone below, the ground above
    const g = new THREE.CylinderGeometry(at(f0), Math.max(0.05, at(f1)), h, 16, 1, true);
    // a ragged rim: every vertex of the band's lower ring pushed in or out a little (the upper ring meets the band above)
    const pos = g.getAttribute('position');
    for (let v = 0; v < pos.count; v++) if (pos.getY(v) < 0 && b < STRATA.length - 1) {
      const k = 1 + (rnd() - 0.5) * 0.12;
      pos.setX(v, pos.getX(v) * k); pos.setZ(v, pos.getZ(v) * k);
    }
    g.computeVertexNormals();
    out.push([g.translate(i.x, top - f0 * deep - h / 2, i.z), STRATA[b]]);
  }
  return out;
}

/** The crystals under an island: a few clusters on the rock, pointing down and out (violet, blue, pale gold). */
export const UNDER_CRYSTALS = ['#c9a8ff', '#9fc4ff', '#ffe4a8'] as const;
export function underCrystals(i: Island, seed: number): Part[] {
  const rnd = mulberry32(seed * 7 + 1), deep = i.r * 1.1, top = i.top - 0.15, out: Part[] = [];
  const clusters = Math.max(2, Math.round(i.r / 5));
  for (let c = 0; c < clusters; c++) {
    const a = rnd() * Math.PI * 2, f = 0.25 + rnd() * 0.45, r = i.r * 0.98 * (1 - f);
    const x = i.x + Math.cos(a) * r, z = i.z + Math.sin(a) * r, y = top - f * deep;
    for (let k = 0; k < 4; k++) {
      const len = 0.8 + rnd() * 1.4, w = 0.18 + rnd() * 0.14;
      const g = new THREE.OctahedronGeometry(1, 0).scale(w, len, w).translate(0, -len, 0)
        .rotateZ((rnd() - 0.5) * 0.9).rotateX((rnd() - 0.5) * 0.9).rotateY(-a);
      // tilted out from the rock along the way it faces
      out.push([g.translate(x + Math.cos(a) * 0.2, y, z + Math.sin(a) * 0.2), UNDER_CRYSTALS[(c + k) % UNDER_CRYSTALS.length]]);
    }
  }
  return out;
}

/** The sea of clouds below the islands: its floor (unlit) and its puffs (lit), both under the bloom's threshold. */
const SEA_FLOOR = '#c9d9ee', SEA_PUFF = '#9fb4d2';

export interface Scenery extends Landmarks {
  /** The deck over the gap of the cloud bridge (layout.ts CLOUD_GAP): shown once the bridge is built. */
  gapDeck: THREE.Object3D;
  /** Turns the windmills' sails by `speed` radians a second (still at 0: no ray back). */
  turn(dt: number, speed: number): void;
}

/**
 * The Tower Windmill as a windmill of the islands: its tower MILL.towerH + MILL.roofH tall standing on y 0 round its
 * axis, its front (the blades' side) +z; its blades round their hub, and where the hub is on the tower.
 */
export function windmill(model: THREE.Object3D): { tower: THREE.BufferGeometry; blades: THREE.BufferGeometry; hub: THREE.Vector3 } {
  const tower = bake(model, WINDMILL_COLOURS, (m) => !isBlades(m)), blades = bake(model, SAIL_COLOURS, isBlades);
  const tb = tower.boundingBox!, s = (MILL.towerH + MILL.roofH) / (tb.max.y - tb.min.y);
  const hub = blades.boundingBox!.getCenter(new THREE.Vector3());
  tower.translate(0, -tb.min.y, 0).scale(s, s, s);
  blades.translate(-hub.x, -hub.y, -hub.z).scale(s, s, s);
  hub.y -= tb.min.y; hub.multiplyScalar(s);
  for (const g of [tower, blades]) { g.computeBoundingBox(); g.computeBoundingSphere(); }
  return { tower, blades, hub };
}

/** The Sky Islands in the scene, and their colliders; `props` - the models of ./props.ts (the grey build's shapes without). */
/** `autumn` - the trees in the leaves of the autumn (AUTUMN_CROWNS); `spring` - in the spring's blossom (SPRING_CROWNS). */
export function buildScenery(scene: THREE.Scene, props?: Pick<SkyProps, 'airship' | 'windmill' | 'flora'>, autumn = false, spring = false): Scenery {
  const rails = placeRails(), { trees, bushes } = placeTrees();
  for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.5 * t.s });

  // ----- the islands: a rock turned upside down under each top (one mesh for all six) -----
  const rocks: Part[] = [], crystals: Part[] = [];
  for (const [id, i] of islandList) {
    rocks.push(...islandStrata(i, ISLAND_SEED[id]));
    // the island's lip up to the ground's edge (the relief is none there): its side only - its top would come through
    // the ground where the relief dips, as the strata's
    rocks.push([new THREE.CylinderGeometry(i.r, i.r * 0.98, 0.5, 20, 1, true).translate(i.x, i.top - 0.25, i.z), ROCK_DARK]);
    crystals.push(...underCrystals(i, ISLAND_SEED[id]));
  }
  paintedAt(scene, 'island-rocks', 0, 0, rocks, 0, 0);
  // the crystals under the islands glow a little of themselves (no light of their own, WORLD-09)
  const glow = new THREE.Mesh(paint(crystals), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, flatShading: true, emissive: '#b79cff', emissiveIntensity: 0.35 }));
  glow.name = 'island-crystals';
  scene.add(glow);
  // the cloud rails on the edges and along the bridges (one instanced mesh)
  instances(scene, 'cloud-rails', new THREE.IcosahedronGeometry(0.75, 1).scale(PUFF.r / 0.75, PUFF.half / 0.75, 1), deckMaterial(mat(CLOUD, { roughness: 1 })), rails, PUFF.lift, false);
  // she sits on them by a ledge (terrain.ts railSeat, src/game/perch.ts)
  railSeat.at = (x, z) => railTop(rails, x, z);
  // the bridges' decks: white cloud slabs from edge to edge, at the height of the ground under them
  // (the bridge with the gap of the cloud bridge: two decks to its edges, the deck over the gap a mesh of its own)
  const decks: Part[] = [], gapDecks: Part[] = [];
  const slabs = (out: Part[], a: Island, ax: number, az: number, from: number, to: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const t0 = from + ((to - from) * k) / n, t1 = from + ((to - from) * (k + 1)) / n, tm = (t0 + t1) / 2;
      const x = a.x + ax * tm, z = a.z + az * tm, y = height(x, z);
      out.push([new THREE.BoxGeometry(BRIDGE_W, 0.5, t1 - t0 + 0.05).rotateY(Math.atan2(ax, az)).translate(x, y - 0.25, z), k % 2 ? '#f4f8ff' : CLOUD]);
    }
  };
  for (const [ka, kb] of BRIDGES) {
    const a = ISLANDS[ka], b = ISLANDS[kb], len = Math.hypot(b.x - a.x, b.z - a.z), ax = (b.x - a.x) / len, az = (b.z - a.z) / len;
    const from = a.r - 0.5, to = len - b.r + 0.5;
    if (ka === CLOUD_GAP.bridge[0] && kb === CLOUD_GAP.bridge[1]) {
      const g0 = CLOUD_GAP.from, g1 = CLOUD_GAP.from + CLOUD_GAP.length;
      slabs(decks, a, ax, az, from, g0, 5); slabs(decks, a, ax, az, g1, to, 5); slabs(gapDecks, a, ax, az, g0, g1, 4);
    } else slabs(decks, a, ax, az, from, to, 12);
  }
  // the decks' own material (./cloud-look.ts): the painted one is the castle's and the mills' too
  const deckPaint = deckMaterial(paintMaterial());
  paintedAt(scene, 'cloud-bridges', 0, 0, decks, 0, 0).material = deckPaint;
  const gapDeck = paintedAt(scene, 'cloud-gap-deck', 0, 0, gapDecks, 0, 0);
  gapDeck.material = deckPaint;
  gapDeck.visible = false;
  // the sea of clouds far below: a pale floor into the haze, and puffs on it. Kept under the bloom's threshold
  // (src/core/renderer.ts, tier 2): lit white, it filled the whole view down over a bridge with its glow and washed out
  // everything in front of it - the floor unlit and a little blue, the puffs a soft grey-blue under the sun. The floor's
  // crests, shade and glints (./cloud-sea.ts) are shares of its colour, as low
  const sea = new THREE.Mesh(new THREE.CircleGeometry(SEA_REACH, 32).rotateX(-Math.PI / 2), cloudSeaMaterial(SEA_FLOOR));
  sea.position.y = CLOUD_SEA; sea.name = 'cloud-sea';
  scene.add(sea);
  const rnd = mulberry32(5), puffs: Put[] = [];
  for (let k = 0; k < 60; k++) { const a = rnd() * Math.PI * 2, r = HALF * (0.2 + rnd() * 1.4); puffs.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 3 + rnd() * 4, rot: rnd() * 6.28 }); }
  instances(scene, 'cloud-puffs', smoothed(new THREE.IcosahedronGeometry(2, 1).scale(1.6, 0.6, 1.2)), puffMaterial(mat(SEA_PUFF, { roughness: 1 })), puffs, 0, false, () => CLOUD_SEA);

  // ----- the trees and bushes of the islands -----
  // with the models: blossom trees and bushes of the core's kit (blossomTrees); the unit tests build the grey shapes
  const flora = props?.flora;
  if (flora) blossomTrees(scene, flora, trees, bushes, autumn, spring);
  else instances(scene, 'trees', paint([
    [new THREE.CylinderGeometry(0.18, 0.25, 2.2, 6).translate(0, 1.1, 0), '#8a6a4a'],
    [new THREE.IcosahedronGeometry(1.4, 0).translate(0, 3, 0), '#8fcf7a'],
  ]), paintMaterial(), trees);
  // the bushes, and with them the cloud bushes the mysterious stars hide behind (./hiding.ts): no draw of their own
  const big = MYSTERY_ROCKS.map((p, i) => ({ x: p.x, z: p.z, s: 1, rot: i * 1.3 }));
  const small = flora ? [] : bushes;
  // with the models: a kit bush round a solid heart in the shade of its leaves (bigBushes; the leaves are cut out and let
  // light through, the heart is what surely hides); without them the faceted bush, larger
  for (const t of big) colliders.push({ x: t.x, z: t.z, r: BUSH_WALL });
  if (flora) {
    instances(scene, 'bushes', bushHeart(), mat(autumn ? AUTUMN_BUSH_HEART : BIG_BUSH_HEART), big);
    bigBushes(scene, flora, big, autumn);
  } else {
    const bushMesh = instances(scene, 'bushes', new THREE.IcosahedronGeometry(0.7, 0).scale(1.2, 0.8, 1.2).translate(0, 0.45, 0), mat('#a6d98a'), [...small, ...big]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(MYSTERY_ROCK.w, MYSTERY_ROCK.h, MYSTERY_ROCK.w);
    big.forEach((t, i) => bushMesh.setMatrixAt(small.length + i, m4.compose(at.set(t.x, height(t.x, t.z), t.z), q.setFromAxisAngle(up, t.rot), size)));
  }

  // ----- the cloud castle: white walls, blue roofs (the first world's castle later) -----
  const towers: Part[] = [[new THREE.BoxGeometry(CASTLE.r * 1.6, 4.5, CASTLE.r * 1.6).translate(0, 2.25, 0), '#f6f9ff']];
  for (const [dx, dz, h] of [[-1, -1, 8.5], [1, -1, 7], [-1, 1, 7], [1, 1, 6.5]] as const) {
    const x = dx * CASTLE.r * 0.8, z = dz * CASTLE.r * 0.8;
    towers.push([new THREE.CylinderGeometry(0.9, 1, h, 10).translate(x, h / 2, z), '#ffffff']);
    towers.push([new THREE.ConeGeometry(1.3, CASTLE.top - h + (dx < 0 && dz < 0 ? 0 : -1.5), 10).translate(x, h + (CASTLE.top - h + (dx < 0 && dz < 0 ? 0 : -1.5)) / 2, z), '#7fb2ff']);
  }
  paintedAt(scene, 'landmark-castle', CASTLE.x, CASTLE.z, towers, 0.3);
  colliders.push({ x: CASTLE.x, z: CASTLE.z, r: CASTLE.r * 1.25 });

  // ----- the dragon island: a green rock with a golden crown of stones (the dragon's place) -----
  const d = LANDMARKS.dragon;
  paintedAt(scene, 'landmark-dragon', d.x, d.z, [
    [new THREE.DodecahedronGeometry(2.6, 0).scale(1.2, 1, 1).translate(0, 2, 0), '#7fbf5a'],
    [new THREE.ConeGeometry(0.6, 2, 6).translate(-1, d.top - 1, 0), '#ffd166'],
    [new THREE.ConeGeometry(0.6, 2.2, 6).translate(0.9, d.top - 1.1, 0.4), '#ffd166'],
  ]);
  colliders.push({ x: d.x, z: d.z, r: 3.2 });

  // ----- the windmills: white towers, orange sails (still at the magic 0) -----
  const sails: THREE.Mesh[] = [];
  const model = props && windmill(props.windmill);
  for (const [k, m] of MILLS.entries()) {
    const name = k === 0 ? 'landmark-mills' : `windmill-${k}`;
    let sail: THREE.Mesh;
    if (model) {
      const tower = new THREE.Mesh(model.tower, paintMaterial());
      tower.name = name; tower.castShadow = true; tower.receiveShadow = true;
      tower.position.set(m.x, height(m.x, m.z), m.z); tower.rotation.y = m.yaw;
      scene.add(tower);
      // the blades on their hub, turning round the axis the tower faces along (its +z)
      sail = new THREE.Mesh(model.blades, paintMaterial());
      sail.position.copy(model.hub).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.yaw).add(tower.position);
      sail.rotation.y = m.yaw;
    } else {
      paintedAt(scene, name, m.x, m.z, [
        [new THREE.CylinderGeometry(MILL.towerR * 0.75, MILL.towerR, MILL.towerH, 10).translate(0, MILL.towerH / 2, 0), '#fff8ee'],
        [new THREE.ConeGeometry(MILL.towerR * 1.1, MILL.roofH, 10).translate(0, MILL.towerH + MILL.roofH / 2, 0), '#ff9a3c'],
      ], m.yaw);
      const wing: Part[] = [];
      // the four wings in the plane across the tower's front, so they turn round its +z as the model's blades do
      for (let s = 0; s < 4; s++) wing.push([new THREE.BoxGeometry(1, MILL.wingR, 0.14).translate(0, MILL.wingR / 2 + 0.4, 0).rotateZ((s / 4) * Math.PI * 2), '#ff8a2a']);
      sail = new THREE.Mesh(paint(wing), paintMaterial());
      sail.position.set(m.x + Math.sin(m.yaw) * (MILL.towerR + 0.3), height(m.x, m.z) + MILL.towerH - 0.6, m.z + Math.cos(m.yaw) * (MILL.towerR + 0.3));
      sail.rotation.y = m.yaw;
    }
    colliders.push({ x: m.x, z: m.z, r: MILL.towerR + 0.3 });
    sail.name = 'mill-sails'; sail.castShadow = true;
    scene.add(sail);
    sails.push(sail);
  }

  // ----- the far islet: violet flowers round a small crystal; the pier's posts -----
  const far = ISLANDS.far, flowers: Put[] = [];
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, r = 2 + (k % 3) * 1.4; flowers.push({ x: far.x + Math.sin(a) * r, z: far.z + Math.cos(a) * r, s: 0.8 + (k % 4) * 0.15, rot: a }); }
  instances(scene, 'far-flowers', paint([
    [new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4).translate(0, 0.25, 0), '#6aa84f'],
    [new THREE.IcosahedronGeometry(0.18, 0).translate(0, 0.55, 0), '#b07cff'],
  ]), paintMaterial(), flowers, 0, false);
  const crystal = LANDMARKS.far;
  paintedAt(scene, 'landmark-far', crystal.x, crystal.z, [[new THREE.OctahedronGeometry(0.9, 0).scale(1, crystal.top / 1.8, 1).translate(0, crystal.top / 2, 0), '#c9a8ff']]);
  colliders.push({ x: crystal.x, z: crystal.z, r: 0.9 });
  const pier = ISLANDS.pier;
  paintedAt(scene, 'pier-posts', SHIP.x, pier.z + pier.r - 0.6, [
    [new THREE.CylinderGeometry(0.2, 0.2, 2, 6).translate(-2.5, 1, 0), '#8a5a3a'],
    [new THREE.CylinderGeometry(0.2, 0.2, 2, 6).translate(2.5, 1, 0), '#8a5a3a'],
  ]);

  const landmarks = buildLandmarks(scene, props?.airship);
  return {
    ...landmarks,
    gapDeck,
    turn: (dt, speed) => { for (const s of sails) s.rotateZ(-dt * speed); },
  };
}
