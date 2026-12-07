/**
 * The roof of one button (PLAY-64; notes-build §4): over every house of the plot - the cells of walls, windows and doors
 * joined side by side - a roof of two slopes over the rectangle of its outer walls, at the height of its highest column,
 * its ridge along the longer side; it hangs over by `EAVES`. A child of six puts walls; slopes cell by cell would leave
 * holes at every corner of an L or a U. The roof's shape is worked out here (pure), its geometry in `roofGeometry`.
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

/** The roofs of the plot: one a house, in the order their first cell is met. */
export function roofsOf(g: Grid): Roof[] {
  const house = (i: number) => g.cols[i].some((p) => ofHouse(p.kind));
  const seen = new Set<number>(), out: Roof[] = [];
  for (let i = 0; i < g.cols.length; i++) {
    if (seen.has(i) || !house(i)) continue;
    // the house: every house cell joined to this one side by side
    const todo = [i], cells: number[] = [];
    seen.add(i);
    while (todo.length) {
      const c = todo.pop()!, x = c % g.w, z = Math.floor(c / g.w);
      cells.push(c);
      for (const [nx, nz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        const n = nx + nz * g.w;
        if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.d || seen.has(n) || !house(n)) continue;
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
