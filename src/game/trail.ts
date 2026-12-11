/**
 * Points along a line of points on the ground (x, z), for a trail laid in the world: the squirrel's tracks of the forest
 * (src/worlds/forest/tracks.ts, WORLD-15) and the reserve's tracks to its finds (src/worlds/reserve/tracks.ts). No
 * three.js here.
 */

export interface TrailPoint { x: number; z: number }

/** Points along a line of points at the distances `ds` (m from its start), each with the line's way there (dx, dz). */
export function along(line: readonly TrailPoint[], ds: readonly number[]): (TrailPoint & { dx: number; dz: number })[] {
  const out: (TrailPoint & { dx: number; dz: number })[] = [];
  for (const want of ds) {
    let left = want;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= len || i === line.length - 2) {
        const k = Math.min(1, left / len), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
        out.push({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx, dz });
        break;
      }
      left -= len;
    }
  }
  return out;
}

/** The start of a line of points up to `dist` m along it. */
export function upTo(line: readonly TrailPoint[], dist: number): TrailPoint[] {
  const out: TrailPoint[] = [line[0]];
  let left = dist;
  for (let i = 0; i < line.length - 1 && left > 0; i++) {
    const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), k = Math.min(1, left / len);
    out.push({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
    left -= len;
  }
  return out;
}

/** The length of a line of points, m. */
export const lengthOf = (line: readonly TrailPoint[]) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.z - line[i].z), 0);
