import * as THREE from 'three';
import { cloudShade } from '../../game/cloud-shade';
import { fbm, smoothstep } from '../../core/util';
import type { WorldGround } from '../../game/world';
import { BRIDGES, BRIDGE_W, CLOUD_GAP, HALF, ISLANDS, LEAP, NOOKS, NOOK_RAIL, NOOK_WAYS, PATHS, POTION_NOOK, POTION_WAY, RAIL, leapAt, leapFrame, type Island, type Nook, type NookWay, type Place, type ZoneId } from './layout';

/**
 * The ground of the Sky Islands, the grey build (WORLD-12): the flat tops of the six islands with a gentle relief, the
 * cloud bridges between them, the sea of clouds far below. She stands on the islands and the bridges only: `resolve`
 * keeps every walker inside them, as the first world keeps her inside its border - the edges are closed (the customer's
 * decision 1 a of 2026-11-18: no fall, no new code of the heroine or the camera). The far islet is one of the islands;
 * no bridge leads to it. Nothing here knows the size of the map but through ./layout.ts (SCALE).
 */

/** m: the nearest distance from (x, z) to a line of points. */
export function lineDist(line: readonly Place[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}
/** m: the nearest way (the middle line of a bridge). */
export const pathDist = (x: number, z: number) => Math.min(...PATHS.map((p) => lineDist(p, x, z)));
/** m: the length of a line of points. */
export const lineLength = (line: readonly Place[]) => line.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - line[i].x, p.z - line[i].z), 0);

/** m: the height of the sea of clouds under the islands (it is seen, never stood on). */
export const CLOUD_SEA = -22;

const islands = Object.entries(ISLANDS) as [ZoneId, Island][];

/** The island (x, z) is on, within its edge, or null. */
export function islandAt(x: number, z: number): ZoneId | null {
  for (const [id, i] of islands) if (Math.hypot(x - i.x, z - i.z) <= i.r) return id;
  return null;
}

/** The nooks of the secrets (layout.ts NOOKS: the islet, the ledge), and their ways from their islands. */
const nooks = Object.entries(NOOKS) as [keyof typeof NOOKS, Nook][];
const nookWays = Object.entries(NOOK_WAYS) as [keyof typeof NOOK_WAYS, NookWay][];
/** The nook (x, z) is on, within its edge, or null. */
export function nookAt(x: number, z: number): keyof typeof NOOKS | null {
  for (const [id, n] of nooks) if (Math.hypot(x - n.x, z - n.z) <= n.r) return id;
  return null;
}

/** Whether the cloud path of the sky's potion and its islet are ground now (./potion.ts sets it every frame). */
export const potionPath = { open: false };
/** On the potion's islet (layout.ts POTION_NOOK), while its path is open. */
export const onPotionNook = (x: number, z: number) => potionPath.open && Math.hypot(x - POTION_NOOK.x, z - POTION_NOOK.z) <= POTION_NOOK.r;
/** On the potion's path (layout.ts POTION_WAY), while it is open: its `along` from the stargazer's island's middle, else null. */
export function potionWayAlong(x: number, z: number): number | null {
  if (!potionPath.open) return null;
  const f = bridgeFrame(POTION_WAY.from, POTION_WAY.to, x, z);
  return f.along >= 0 && f.along <= f.len && Math.abs(f.across) <= POTION_WAY.w / 2 ? f.along : null;
}

/** A bridge in its own frame: (along, across) of (x, z) from the middle of island `a` toward `b`, its length between the middles. */
function bridgeFrame(a: Island, b: Island, x: number, z: number) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), ax = (b.x - a.x) / len, az = (b.z - a.z) / len, dx = x - a.x, dz = z - a.z;
  return { along: dx * ax + dz * az, across: -dx * az + dz * ax, len, ax, az };
}
/** The bridge (x, z) is on, as the pair of its islands, or null: its deck lies between the islands' edges, BRIDGE_W wide. */
export function bridgeAt(x: number, z: number): readonly [ZoneId, ZoneId] | null {
  for (const pair of BRIDGES) {
    const f = bridgeFrame(ISLANDS[pair[0]], ISLANDS[pair[1]], x, z);
    if (f.along >= 0 && f.along <= f.len && Math.abs(f.across) <= BRIDGE_W / 2) return pair;
  }
  return null;
}

/** The way to a nook (x, z) is on, its middle line from the island's middle to the nook's, or null. */
export function nookWayAt(x: number, z: number): keyof typeof NOOK_WAYS | null {
  for (const [id, w] of nookWays) {
    const f = bridgeFrame(w.from, w.to, x, z);
    if (f.along >= 0 && f.along <= f.len && Math.abs(f.across) <= w.w / 2) return id;
  }
  return null;
}
/** m: the height of the way to a nook `along` m from its island's middle: from the island's top at its edge to the nook's at its edge. */
export function nookWayY(w: NookWay, along: number): number {
  const len = Math.hypot(w.to.x - w.from.x, w.to.z - w.from.z), u = Math.max(0, Math.min(1, (along - w.from.r) / (len - w.from.r - w.to.r)));
  return w.from.top + (w.to.top - w.from.top) * (w.slide ? u * (2 - u) : u);
}

/** Whether the cloud bridge over the gap (layout.ts CLOUD_GAP) is built: until then she cannot walk across the gap. */
let gapBuilt = false;
export function setCloudGap(built: boolean) { gapBuilt = built; }
export const cloudGapBuilt = () => gapBuilt;
const GAP_A = ISLANDS[CLOUD_GAP.bridge[0]], GAP_B = ISLANDS[CLOUD_GAP.bridge[1]];
/** Whether (x, z) is over the gap, within its clouds to each side. */
export function inCloudGap(x: number, z: number): boolean {
  const f = bridgeFrame(GAP_A, GAP_B, x, z);
  return f.along >= CLOUD_GAP.from && f.along <= CLOUD_GAP.from + CLOUD_GAP.length && Math.abs(f.across) <= CLOUD_GAP.half;
}
/** m: the deck of a bridge `along` m from island `a` toward `c`: straight from top to top, with a soft sag in the middle. */
const deckY = (a: Island, c: Island, along: number, len: number) => { const u = along / len; return a.top + (c.top - a.top) * u - Math.sin(u * Math.PI) * 0.3; };

/**
 * The ground of the leap (layout.ts LEAP): the deck and the field of clouds are ground always, the open sea between them
 * only while she is led over it (`leaping`, ./leap-play.ts). All flat, at the top of the windmill island's edge.
 */
export const leapPath = { leaping: false };
/** Which part of the leap's ground (x, z) is on: 'deck', 'field', 'gap' (only while she leaps), or null. */
export function leapPart(x: number, z: number): 'deck' | 'field' | 'gap' | null {
  const { u, w } = leapFrame(x, z), a = Math.abs(w);
  if (u >= LEAP.deckFrom && u <= LEAP.deckTo && a <= LEAP.deckW / 2) return 'deck';
  if (u >= LEAP.fieldFrom && u <= LEAP.fieldTo && a <= LEAP.fieldW / 2) return 'field';
  if (leapPath.leaping && u > LEAP.deckTo && u < LEAP.fieldFrom && a <= LEAP.fieldW / 2) return 'gap';
  return null;
}

/** Whether (x, z) is on the leap's deck or field, or a metre or two round them. */
export function leapNear(x: number, z: number): boolean {
  const { u, w } = leapFrame(x, z);
  return u >= LEAP.deckFrom - 0.5 && u <= LEAP.fieldTo + 1.5 && Math.abs(w) <= LEAP.fieldW / 2 + 1.5;
}

/** What she can stand on: an island or a bridge. */
export const onGround = (x: number, z: number) => islandAt(x, z) !== null || bridgeAt(x, z) !== null || nookAt(x, z) !== null || nookWayAt(x, z) !== null
  || onPotionNook(x, z) || potionWayAlong(x, z) !== null || leapPart(x, z) !== null;

/** m: the top of an island at (x, z): its height and a gentle relief, flat toward its middle and its bridges. */
function islandTop(i: Island, x: number, z: number): number {
  const relief = (fbm(x * 0.06 + 3.1, z * 0.06 + 7.4) - 0.5) * 0.8;
  return i.top + relief * smoothstep(2, 6, pathDist(x, z)) * (1 - smoothstep(i.r - 3, i.r, Math.hypot(x - i.x, z - i.z)));
}

export function height(x: number, z: number): number {
  const on = islandAt(x, z);
  if (on) return islandTop(ISLANDS[on], x, z);
  // the nooks of the secrets: flat tops, and their ways from their islands
  const nook = nookAt(x, z);
  if (nook) return NOOKS[nook].top;
  const way = nookWayAt(x, z);
  if (way) { const w = NOOK_WAYS[way]; return nookWayY(w, bridgeFrame(w.from, w.to, x, z).along); }
  // the leap's deck, field and (while she leaps) the air between: flat
  if (leapPart(x, z)) return LEAP.top;
  // the potion's islet and its cloud path, while open
  if (onPotionNook(x, z)) return POTION_NOOK.top;
  const pw = potionWayAlong(x, z);
  if (pw !== null) return nookWayY(POTION_WAY, pw);
  // over the gap the deck's height holds, built or not: a hop onto a cloud of the bridge never drops her
  if (inCloudGap(x, z)) { const f = bridgeFrame(GAP_A, GAP_B, x, z); return deckY(GAP_A, GAP_B, f.along, f.len); }
  const b = bridgeAt(x, z);
  if (b) {
    // the deck runs straight from the top of one island to the other, with a soft sag in the middle
    const a = ISLANDS[b[0]], c = ISLANDS[b[1]], f = bridgeFrame(a, c, x, z);
    return deckY(a, c, f.along, f.len);
  }
  return CLOUD_SEA;
}

const C = (hex: string) => new THREE.Color(hex);
// the grass greener than the grey build's pale one: under the islands' warm light that one read as sand (2026-12-07)
const grass = C('#a6d88c'), grass2 = C('#c4e7a6'), stone = C('#d9d4e8'), cloud = C('#ffffff');
/**
 * The ground of an island not of one colour (the customer's word of 2026-12-07, «да, лес и небо»): patches of deeper
 * clover and of pale meadow by two noises, a trodden cream edge along the paths before their cloud-white middle.
 */
const clover = C('#7fbf6c'), meadow = C('#eef3c4'), trodden = C('#efe2c6');
export const PATCH_FREQ = 0.19, PATCH_AT = [0.58, 0.68] as const;
/** The accent of each island's top (docs/worlds/world-5.md «Карта»): the castle white and blue, the dragons' green and gold… */
const ACCENT: Record<ZoneId, string> = { castle: '#dbe9ff', observatory: '#e4dcff', dragon: '#c8e6a0', mills: '#ffe2b8', pier: '#ffd6d0', far: '#e8d0ff' };
/** The colour of the ground: soft grass with the island's accent, its edge stone, the bridges cloud-white (grey build). */
/**
 * The ground of the winter (WORLD-31): its own colours, no snow of the shader on it (./winter-look.ts) - a snow a shade
 * colder and darker than the clouds, lilac-blue in drifts of two tones, so an island never melts into the clouds and the
 * haze round it; the ways the lightest, a pale blue along a trodden blue edge (not the clouds' white: lit under the
 * winter's sun it crossed the bloom's threshold, src/core/renderer.ts 0.9, and at q2 its glow washed out a task standing
 * by a way - the feeders, 2026-12-12); the rim of the island in the shadow of the snow, deeper, where the rail of clouds
 * stands - she sees where the island ends.
 */
export const WINTER_GROUND = { snow: '#aab3dc', snow2: '#bcc3e6', trodden: '#8e99cc', way: '#d4daf0', rim: '#77709f' } as const;
const wSnow = C(WINTER_GROUND.snow), wSnow2 = C(WINTER_GROUND.snow2), wTrodden = C(WINTER_GROUND.trodden), wWay = C(WINTER_GROUND.way), wRim = C(WINTER_GROUND.rim);
/** m: the rim of an island in the winter begins this far inside its edge (the rail of clouds stands RAIL inside it). */
export const WINTER_RIM = 2.6;

/**
 * The ground of the spring (WORLD-31): the cat says the islands turned green, so they do - a fresh green over the whole
 * top, the islands' pale accents barely over it, clover deeper and young patches lighter green in place of the cream
 * meadow; the ways a pale green cream along a soft green edge, not the clouds' white (the lead's pictures of 2026-12-13:
 * the castle's island read beige-white with a few tufts).
 */
export const SPRING_GROUND = { grass: '#8fd468', grass2: '#a9e07a', clover: '#62b84a', young: '#c4ec86', trodden: '#bfe08c', way: '#e8f2c4', accent: 0.12 } as const;
const sGrass = C(SPRING_GROUND.grass), sGrass2 = C(SPRING_GROUND.grass2), sClover = C(SPRING_GROUND.clover), sYoung = C(SPRING_GROUND.young), sTrodden = C(SPRING_GROUND.trodden), sWay = C(SPRING_GROUND.way);

export function groundColor(x: number, z: number, out: THREE.Color, winter = false, spring = false): THREE.Color {
  const on = islandAt(x, z);
  if (!on) return out.copy(cloud);
  const i = ISLANDS[on];
  if (winter) {
    out.copy(wSnow).lerp(wSnow2, smoothstep(0.35, 0.7, fbm(x * 0.08, z * 0.08, 2)));
    const p = pathDist(x, z);
    out.lerp(wTrodden, 0.8 * (1 - smoothstep(2.2, 3.2, p)));
    out.lerp(wWay, 1 - smoothstep(1.2, 2.2, p));
    return out.lerp(wRim, smoothstep(i.r - WINTER_RIM, i.r - 0.4, Math.hypot(x - i.x, z - i.z)));
  }
  out.copy(spring ? sGrass : grass).lerp(spring ? sGrass2 : grass2, smoothstep(0.35, 0.7, fbm(x * 0.08, z * 0.08, 2))).lerp(C(ACCENT[on]), spring ? SPRING_GROUND.accent : 0.45);
  out.lerp(spring ? sClover : clover, 0.9 * smoothstep(PATCH_AT[0], PATCH_AT[1], fbm(x * PATCH_FREQ + 7, z * PATCH_FREQ - 3, 2)));
  out.lerp(spring ? sYoung : meadow, 0.8 * smoothstep(PATCH_AT[0], PATCH_AT[1], fbm(x * PATCH_FREQ - 11, z * PATCH_FREQ + 5, 2)));
  const p = pathDist(x, z);
  out.lerp(spring ? sTrodden : trodden, 0.6 * (1 - smoothstep(2.2, 3.2, p)));
  out.lerp(spring ? sWay : cloud, 1 - smoothstep(1.2, 2.2, p));
  return out.lerp(stone, smoothstep(i.r - RAIL - 0.6, i.r - 0.2, Math.hypot(x - i.x, z - i.z)));
}

export interface Collider { x: number; z: number; r: number }
/** The round obstacles of the islands (the castle, the towers, the mills, characters); emptied as the world is left (./index.ts). */
export const colliders: Collider[] = [];

/**
 * The nearest place to `p` a walker of `radius` stands on whole: inside an island by RAIL and its radius (the cloud rail
 * on the edge), or on a bridge's deck by its radius. The islands and the decks are round and straight shapes, so the
 * nearest point of each is taken and the nearest of them kept.
 */
export function keepOn(p: { x: number; z: number }, radius: number): void {
  let best: { x: number; z: number } | null = null, bestD = Infinity;
  for (const [, i] of islands) {
    const max = i.r - RAIL - radius, dx = p.x - i.x, dz = p.z - i.z, d = Math.hypot(dx, dz);
    if (d <= max) return;
    const q = d > 1e-9 ? { x: i.x + (dx / d) * max, z: i.z + (dz / d) * max } : { x: i.x, z: i.z };
    const e = Math.hypot(q.x - p.x, q.z - p.z);
    if (e < bestD) { bestD = e; best = q; }
  }
  for (const [ka, kb] of BRIDGES) {
    const a = ISLANDS[ka], b = ISLANDS[kb], f = bridgeFrame(a, b, p.x, p.z), half = BRIDGE_W / 2 - radius;
    // the bridge with the gap, not built yet: two decks, each to the gap's edge
    const gap = !gapBuilt && ka === CLOUD_GAP.bridge[0] && kb === CLOUD_GAP.bridge[1];
    const spans: [number, number][] = gap ? [[0, CLOUD_GAP.from - radius], [CLOUD_GAP.from + CLOUD_GAP.length + radius, f.len]] : [[0, f.len]];
    for (const [s0, s1] of spans) {
      const along = Math.max(s0, Math.min(s1, f.along)), across = Math.max(-half, Math.min(half, f.across));
      if (along === f.along && across === f.across) return;
      const q = { x: a.x + f.ax * along - f.az * across, z: a.z + f.az * along + f.ax * across };
      const e = Math.hypot(q.x - p.x, q.z - p.z);
      if (e < bestD) { bestD = e; best = q; }
    }
  }
  // the nooks of the secrets (inside their own rail) and the ways to them, as the islands and the bridges
  for (const [, n] of nooks) {
    const max = n.r - NOOK_RAIL - radius, dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz);
    if (d <= max) return;
    const q = d > 1e-9 ? { x: n.x + (dx / d) * max, z: n.z + (dz / d) * max } : { x: n.x, z: n.z };
    const e = Math.hypot(q.x - p.x, q.z - p.z);
    if (e < bestD) { bestD = e; best = q; }
  }
  for (const [, w] of nookWays) {
    const f = bridgeFrame(w.from, w.to, p.x, p.z), half = w.w / 2 - radius;
    const along = Math.max(0, Math.min(f.len, f.along)), across = Math.max(-half, Math.min(half, f.across));
    if (along === f.along && across === f.across) return;
    const q = { x: w.from.x + f.ax * along - f.az * across, z: w.from.z + f.az * along + f.ax * across };
    const e = Math.hypot(q.x - p.x, q.z - p.z);
    if (e < bestD) { bestD = e; best = q; }
  }
  // the leap's deck and field (and the gap while she leaps): the nearest point of each rectangle, as a way
  for (const [u0, u1, half] of [[LEAP.deckFrom, LEAP.deckTo, LEAP.deckW / 2], [LEAP.fieldFrom, LEAP.fieldTo, LEAP.fieldW / 2], ...(leapPath.leaping ? [[LEAP.deckTo, LEAP.fieldFrom, LEAP.fieldW / 2] as const] : [])] as const) {
    const f = leapFrame(p.x, p.z), h = half - radius, along = Math.max(u0, Math.min(u1, f.u)), across = Math.max(-h, Math.min(h, f.w));
    // the field takes her only once she is over it: an ordinary jump off the deck's end is not carried across the clouds
    if (u0 === LEAP.fieldFrom && f.u < LEAP.fieldFrom - 0.3) continue;
    if (along === f.u && across === f.w) return;
    const q = leapAt(along, across), e = Math.hypot(q.x - p.x, q.z - p.z);
    if (e < bestD && e < 3) { bestD = e; best = q; }   // only a walker by it: one far out is put back to the way she came from
  }
  // the potion's islet and its path, while open: as a nook and its way
  if (potionPath.open) {
    const n = POTION_NOOK, max = n.r - NOOK_RAIL - radius, dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz);
    if (d <= max) return;
    const q = d > 1e-9 ? { x: n.x + (dx / d) * max, z: n.z + (dz / d) * max } : { x: n.x, z: n.z };
    const e = Math.hypot(q.x - p.x, q.z - p.z);
    if (e < bestD) { bestD = e; best = q; }
    const w = POTION_WAY, f = bridgeFrame(w.from, w.to, p.x, p.z), half = w.w / 2 - radius;
    const along = Math.max(0, Math.min(f.len, f.along)), across = Math.max(-half, Math.min(half, f.across));
    if (along === f.along && across === f.across) return;
    const r = { x: w.from.x + f.ax * along - f.az * across, z: w.from.z + f.az * along + f.ax * across };
    const er = Math.hypot(r.x - p.x, r.z - p.z);
    if (er < bestD) { bestD = er; best = r; }
  }
  if (best) { p.x = best.x; p.z = best.z; }
}

/** Keeps a walker out of the obstacles and on the islands and the bridges. */
export function resolve(p: { x: number; z: number }, radius: number) {
  for (const c of colliders) {
    const dx = p.x - c.x, dz = p.z - c.z, min = c.r + radius, d2 = dx * dx + dz * dz;
    if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2); p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
  }
  keepOn(p, radius);
}

/** Where a camera ray meets the ground (tap-to-walk): steps along the ray, then halves the last step. */
export function raycast(origin: THREE.Vector3, dir: THREE.Vector3, out: THREE.Vector3): boolean {
  if (dir.y >= 0) return false;
  let t0 = 0, t1 = 0;
  for (let i = 0; i < 400; i++) {
    t1 = t0 + 0.5;
    const x = origin.x + dir.x * t1, y = origin.y + dir.y * t1, z = origin.z + dir.z * t1;
    if (y <= height(x, z)) {
      for (let k = 0; k < 12; k++) {
        const tm = (t0 + t1) / 2, xm = origin.x + dir.x * tm, ym = origin.y + dir.y * tm, zm = origin.z + dir.z * tm;
        if (ym <= height(xm, zm)) t1 = tm; else t0 = tm;
      }
      out.copy(origin).addScaledVector(dir, t1);
      out.y = height(out.x, out.z);
      return true;
    }
    t0 = t1;
  }
  return false;
}

/**
 * The seat on the rail of clouds by a ledge (src/game/perch.ts; the customer's «1,2,3,4 - да» of 2026-12-09: she sits on the
 * edge of an island over the sea of clouds): ./scenery.ts puts the rails and tells the height of their tops here.
 */
export const railSeat: { at: ((x: number, z: number) => number | null) | null } = { at: null };

export const ground: WorldGround = {
  height, resolve, raycast,
  // the islands' edges over the sea of clouds are places to sit, on the rail of clouds that stands on them
  ledges: true,
  // no seat on the leap's deck or its field: the button of the sit would lie by the jump's
  noSeat: (x, z) => leapNear(x, z),
  seatAt: (x, z) => railSeat.at?.(x, z) ?? null,
  block: (x, z, r) => { colliders.push({ x, z, r }); },
};

/** The tops of the islands as one mesh, coloured by vertex: a disc of rings for each, at its relief. */
// rings and sectors fine enough for the patches of the ground (a ring some 0.8 m on the largest island)
export function buildGround(rings = 26, sectors = 64, winter = false, spring = false): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
  for (const [, i] of islands) {
    const base = pos.length / 3;
    const put = (x: number, z: number) => { pos.push(x, height(x, z), z); groundColor(x, z, c, winter, spring); col.push(c.r, c.g, c.b); };
    put(i.x, i.z);
    for (let r = 1; r <= rings; r++) for (let s = 0; s < sectors; s++) {
      const a = (s / sectors) * Math.PI * 2, d = (i.r * r) / rings * 0.999;
      put(i.x + Math.sin(a) * d, i.z + Math.cos(a) * d);
    }
    const at = (r: number, s: number) => base + 1 + (r - 1) * sectors + (s % sectors);
    // counter-clockwise seen from above (the sectors go round from +z toward +x): the ground faces up. It faced down
    // till 2026-12-07 - culled from above, the islands' tops were the lilac cap of the rock under them
    for (let s = 0; s < sectors; s++) idx.push(base, at(1, s), at(1, s + 1));
    for (let r = 1; r < rings; r++) for (let s = 0; s < sectors; s++) idx.push(at(r, s), at(r + 1, s + 1), at(r, s + 1), at(r, s), at(r + 1, s), at(r + 1, s + 1));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, cloudShade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  mesh.receiveShadow = true;
  mesh.name = 'sky-ground';
  return mesh;
}

/** m: the sea of clouds reaches this far past the half of the map, into the fog. */
export const SEA_REACH = HALF * 2.5;
