/**
 * The roof of one button (PLAY-64; notes-build §4): over every room of the plot - cells no wall, window or door stands in,
 * shut in by them on every side - a roof of two slopes over the rectangle of the room and its walls, at the height of its
 * highest wall, its ridge along the longer side; it hangs over by `EAVES`. A lone wall, a row, an L or a U is no room and
 * has no roof yet (the report of 2026-12-09: a roof stood over a single wall; the customer's «делаем сразу все пункты по
 * максимуму» of the same day): the roof comes as she closes the walls. Rooms that share a wall have one roof over them all.
 * The roof's shape is worked out here (pure), its geometry in `roofGeometry`.
 */
import * as THREE from 'three';
import type { Grid } from './grid';
import { roleOf } from './pieces';

/** The kinds a house is made of, by their role (./pieces.ts `roleOf`: the start of their id, or a world shape's role). */
export const HOUSE = ['wall', 'door'];
/** How tall each kind stands, m (the rest one metre). */
export const TALL: Record<string, number> = { floor: 0.15, path: 0.05, flowerbed: 0.25, bed: 0.1, stump: 0.45, coralbed: 0.2, cloudstep: 0.3, cot: 0.45, table: 0.75 };
/** The overhang of the roof, m; its rise over half its width. */
export const EAVES = 0.2, PITCH = 0.75;

export const tallOf = (kind: string) => TALL[kind] ?? TALL[kind.split('_')[0]] ?? 1;
const ofHouse = (kind: string) => HOUSE.includes(roleOf(kind));

/** A roof in cells of the plot: the rectangle x0..x1, z0..z1 (the last cells included), its eaves' height, its ridge. */
export interface Roof { x0: number; z0: number; x1: number; z1: number; y: number; along: 'x' | 'z' }

/** The cells of the plot shut in by walls, windows and doors: not reached from beyond its edge, side by side, past none of them. */
export function insideOf(g: Grid): boolean[] {
  const house = (i: number) => g.cols[i].some((p) => ofHouse(p.kind));
  const out = new Array<boolean>(g.cols.length).fill(false);
  // from every cell of the edge that is no wall, the open ground spreads side by side
  const todo: number[] = [];
  for (let x = 0; x < g.w; x++) for (const z of [0, g.d - 1]) todo.push(x + z * g.w);
  for (let z = 0; z < g.d; z++) for (const x of [0, g.w - 1]) todo.push(x + z * g.w);
  const open = new Array<boolean>(g.cols.length).fill(false);
  while (todo.length) {
    const c = todo.pop()!;
    if (open[c] || house(c)) continue;
    open[c] = true;
    const x = c % g.w, z = Math.floor(c / g.w);
    for (const [nx, nz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) if (nx >= 0 && nz >= 0 && nx < g.w && nz < g.d) todo.push(nx + nz * g.w);
  }
  for (let i = 0; i < out.length; i++) out[i] = !open[i] && !house(i);
  return out;
}

/** The roofs of the plot: one over each set of rooms that touch, in the order their first cell is met. */
export function roofsOf(g: Grid): Roof[] {
  const inside = insideOf(g);
  const house = (i: number) => g.cols[i].some((p) => ofHouse(p.kind));
  const at = (x: number, z: number) => x + z * g.w;
  // a room: its inside cells side by side, and its rectangle with the walls round it
  const seen = new Set<number>(), rects: { x0: number; z0: number; x1: number; z1: number }[] = [];
  for (let i = 0; i < inside.length; i++) {
    if (seen.has(i) || !inside[i]) continue;
    const todo = [i], xs: number[] = [], zs: number[] = [];
    seen.add(i);
    while (todo.length) {
      const c = todo.pop()!, x = c % g.w, z = Math.floor(c / g.w);
      xs.push(x); zs.push(z);
      for (const [nx, nz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        const n = at(nx, nz);
        if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.d || seen.has(n) || !inside[n]) continue;
        seen.add(n); todo.push(n);
      }
    }
    rects.push({ x0: Math.max(0, Math.min(...xs) - 1), z0: Math.max(0, Math.min(...zs) - 1), x1: Math.min(g.w - 1, Math.max(...xs) + 1), z1: Math.min(g.d - 1, Math.max(...zs) + 1) });
  }
  // rooms whose rectangles meet (a wall between them) are one house under one roof
  const meet = (a: typeof rects[number], b: typeof rects[number]) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1;
  for (let merged = true; merged;) {
    merged = false;
    for (let a = 0; a < rects.length && !merged; a++) for (let b = a + 1; b < rects.length && !merged; b++) {
      if (!meet(rects[a], rects[b])) continue;
      const r = rects[a], o = rects[b];
      rects[a] = { x0: Math.min(r.x0, o.x0), z0: Math.min(r.z0, o.z0), x1: Math.max(r.x1, o.x1), z1: Math.max(r.z1, o.z1) };
      rects.splice(b, 1); merged = true;
    }
  }
  return rects.map((r) => {
    // its height: the highest wall in its rectangle (a window or a lamp on top of a wall lifts it, a stool inside does not)
    let y = 0;
    for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) {
      const c = at(x, z);
      if (house(c)) y = Math.max(y, g.cols[c].reduce((h, p) => h + tallOf(p.kind), 0));
    }
    return { ...r, y, along: r.x1 - r.x0 >= r.z1 - r.z0 ? 'x' : 'z' } as Roof;
  });
}

/**
 * The roofs still to come: each set of walls, windows and doors side by side that no roof stands over yet - its rectangle,
 * its highest wall - as the roof it would get once it shuts a room in (./render.ts `building`: drawn as a faint outline).
 */
export function pendingRoofsOf(g: Grid, roofs: readonly Roof[] = roofsOf(g)): Roof[] {
  const house = (i: number) => g.cols[i].some((p) => ofHouse(p.kind));
  const under = (x: number, z: number) => roofs.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  const seen = new Set<number>(), out: Roof[] = [];
  for (let i = 0; i < g.cols.length; i++) {
    if (seen.has(i) || !house(i) || under(i % g.w, Math.floor(i / g.w))) continue;
    const todo = [i], cells: number[] = [];
    seen.add(i);
    while (todo.length) {
      const c = todo.pop()!, x = c % g.w, z = Math.floor(c / g.w);
      cells.push(c);
      for (const [nx, nz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        const n = nx + nz * g.w;
        if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.d || seen.has(n) || !house(n) || under(nx, nz)) continue;
        seen.add(n); todo.push(n);
      }
    }
    const xs = cells.map((c) => c % g.w), zs = cells.map((c) => Math.floor(c / g.w));
    const y = Math.max(...cells.map((c) => g.cols[c].reduce((h, p) => h + tallOf(p.kind), 0)));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    out.push({ x0, z0, x1, z1, y, along: x1 - x0 >= z1 - z0 ? 'x' : 'z' });
  }
  return out;
}

/** The corners of a roof in the plot's own space: the eaves' four (z0 side first) and the ridge's two ends. */
function roofCorners(r: Roof, g: Pick<Grid, 'w' | 'd'>) {
  let ax0 = r.x0 - g.w / 2 - EAVES, ax1 = r.x1 + 1 - g.w / 2 + EAVES, az0 = r.z0 - g.d / 2 - EAVES, az1 = r.z1 + 1 - g.d / 2 + EAVES;
  const swap = r.along === 'z';
  if (swap) [ax0, ax1, az0, az1] = [az0, az1, ax0, ax1];
  const half = (az1 - az0) / 2, zm = (az0 + az1) / 2, top = r.y + half * PITCH;
  const P = (x: number, y: number, z: number): [number, number, number] => (swap ? [z, y, x] : [x, y, z]);
  return { eaves: [P(ax0, r.y, az0), P(ax1, r.y, az0), P(ax1, r.y, az1), P(ax0, r.y, az1)], ridge: [P(ax0, top, zm), P(ax1, top, zm)] };
}

/**
 * How high the roof's slope is over (x, z) in the plot's own space (as `roofGeometry`: its middle at 0, one metre a cell),
 * m from the plot's ground; null beyond the roof with its eaves. The slopes rise from the eaves' height to the ridge
 * (a place to sit on the roof, ../perch.ts on the glade).
 */
export function roofTopAt(r: Roof, g: Pick<Grid, 'w' | 'd'>, x: number, z: number): number | null {
  const ax0 = r.x0 - g.w / 2 - EAVES, ax1 = r.x1 + 1 - g.w / 2 + EAVES, az0 = r.z0 - g.d / 2 - EAVES, az1 = r.z1 + 1 - g.d / 2 + EAVES;
  if (x < ax0 || x > ax1 || z < az0 || z > az1) return null;
  // across the ridge: z when it runs along x, x when along z
  const [lo, hi, at] = r.along === 'x' ? [az0, az1, z] : [ax0, ax1, x];
  const half = (hi - lo) / 2;
  return r.y + (half - Math.abs(at - (lo + hi) / 2)) * PITCH;
}

/** The edges of a roof, as pairs of points: the four eaves, the ridge, the four slopes' edges from the corners up to it. */
export function roofEdges(r: Roof, g: Pick<Grid, 'w' | 'd'>): [number, number, number][][] {
  const { eaves: [a, b, c, d], ridge: [p, q] } = roofCorners(r, g);
  return [[a, b], [b, c], [c, d], [d, a], [p, q], [a, p], [d, p], [b, q], [c, q]];
}

/**
 * The geometry of a roof in the plot's own space (its middle at 0, one metre a cell, y up from the plot's ground): two
 * slopes and two gables, with their normals; one geometry for all the roofs of the plot when merged by the caller.
 */
export function roofGeometry(r: Roof, g: Pick<Grid, 'w' | 'd'>): THREE.BufferGeometry {
  // the rectangle in metres, with the eaves
  let ax0 = r.x0 - g.w / 2 - EAVES, ax1 = r.x1 + 1 - g.w / 2 + EAVES, az0 = r.z0 - g.d / 2 - EAVES, az1 = r.z1 + 1 - g.d / 2 + EAVES;
  // worked out with the ridge along x; along z the two axes swap
  const swap = r.along === 'z';
  if (swap) [ax0, ax1, az0, az1] = [az0, az1, ax0, ax1];
  const half = (az1 - az0) / 2, zm = (az0 + az1) / 2, top = r.y + half * PITCH;
  const P = (x: number, y: number, z: number) => (swap ? [z, y, x] : [x, y, z]);
  const tris = [
    // the slope towards z0, the slope towards z1
    [P(ax0, r.y, az0), P(ax1, top, zm), P(ax1, r.y, az0)], [P(ax0, r.y, az0), P(ax0, top, zm), P(ax1, top, zm)],
    [P(ax0, r.y, az1), P(ax1, r.y, az1), P(ax1, top, zm)], [P(ax0, r.y, az1), P(ax1, top, zm), P(ax0, top, zm)],
    // the gables
    [P(ax0, r.y, az0), P(ax0, r.y, az1), P(ax0, top, zm)], [P(ax1, r.y, az0), P(ax1, top, zm), P(ax1, r.y, az1)],
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  geo.computeVertexNormals();
  return geo;
}
