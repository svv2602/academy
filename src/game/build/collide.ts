/**
 * What of the building keeps the heroine out (PLAY-64): the game's obstacles are circles (`WorldGround.block`), so a
 * cell that stands in her way is four circles reaching its edges. A cell stands in her way when its column holds a piece
 * of a solid kind and no door; she walks over a floor, a path, a flowerbed (the ground there); the floors above are
 * height and look, not a place to walk (no stairs in the first version).
 *
 * Four circles of 0.3 m at ±0.2 m from the middle reach the cell's edges exactly: two walls side by side leave no gap
 * (their circles touch), a door between two walls leaves its whole metre - she (0.4 m) passes with 0.1 m each side.
 */
import type { Grid } from './grid';
import { edgePieces, edgePlace, type Edges } from './edges';
import { roleOf } from './pieces';

/** The kinds that stand in her way, by their role (./pieces.ts `roleOf`: the start of their id - a colour after it, `wall_blue` -
 * or a world shape's role: the log wall is a wall, the stump a bench). */
export const SOLID = ['wall', 'fence', 'lamp', 'bench', 'pethouse'];
/** The kinds that let her through whatever stands with them in the column. */
export const PASS = ['door'];
/** The radius of a circle of a solid cell and its offset from the cell's middle, m. */
export const CELL_R = 0.3, CELL_OFF = 0.2;

const isKind = (kind: string, of: readonly string[]) => of.includes(roleOf(kind));

/**
 * A wall or a window on an edge (./edges.ts) is a row of five circles of 0.1 m along its line, at -0.35..0.35 m from its
 * middle: no gap for her along it (0.175 m apart) nor at a corner of two (0.01 m between their end circles); a door on
 * the edge beside it - no circles - leaves 1.1 m, and a door at a corner, a wall across its end (de's case of
 * 2026-12-09: the end circle at 0.15 + 0.1 m from the corner took 0.25 m of a door's metre with 0.15 m circles at
 * ±0.4), has its middle 0.52 m from the nearest circle - she (0.4 m) passes. A door on an edge lets her through.
 */
export const EDGE_R = 0.1, EDGE_STEPS = [-0.35, -0.175, 0, 0.175, 0.35];

/** A gate keeps her out as a fence does while it is shut; open (`open` holds its cell `"x,z"`), it lets her through. */
export const GATE = 'gate';
/** Whether the cell keeps her out. */
export function solidAt(g: Grid, x: number, z: number, open?: ReadonlySet<string>): boolean {
  const col = g.cols[x + z * g.w] ?? [];
  const gate = col.some((p) => isKind(p.kind, [GATE]));
  if (gate && open?.has(`${x},${z}`) && !col.some((p) => isKind(p.kind, SOLID))) return false;
  return (gate || col.some((p) => isKind(p.kind, SOLID))) && !col.some((p) => isKind(p.kind, PASS));
}

/**
 * The circles of the plot in the world: the plot's middle at `origin`, turned by `yaw` (as the place stands it), one
 * metre a cell.
 */
export function circlesOf(g: Grid, origin: { x: number; z: number }, yaw = 0, open?: ReadonlySet<string>, edges?: Edges | null): { x: number; z: number; r: number }[] {
  const c = Math.cos(yaw), s = Math.sin(yaw), out: { x: number; z: number; r: number }[] = [];
  // the walls on the edges: an edge keeps her out when a wall or a window stands on it and no door
  if (edges) {
    const seen = new Set<string>();
    for (const { axis, i, j } of edgePieces(edges)) {
      const key = `${axis}${i},${j}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const col = (axis === 'x' ? edges.x[i + j * (edges.w + 1)] : edges.z[j + i * edges.w]);
      if (col.some((p) => isKind(p.kind, PASS)) || !col.some((p) => isKind(p.kind, SOLID))) continue;
      const m = edgePlace(edges, axis, i, j);
      for (const t of EDGE_STEPS) {
        const lx = m.x + (axis === 'z' ? t : 0), lz = m.z + (axis === 'x' ? t : 0);
        out.push({ x: origin.x + lx * c + lz * s, z: origin.z - lx * s + lz * c, r: EDGE_R });
      }
    }
  }
  for (let z = 0; z < g.d; z++) for (let x = 0; x < g.w; x++) {
    if (!solidAt(g, x, z, open)) continue;
    const mx = x - g.w / 2 + 0.5, mz = z - g.d / 2 + 0.5;
    for (const [ox, oz] of [[-CELL_OFF, -CELL_OFF], [CELL_OFF, -CELL_OFF], [CELL_OFF, CELL_OFF], [-CELL_OFF, CELL_OFF]]) {
      const lx = mx + ox, lz = mz + oz;
      // the turn as three.js turns round y: x' = x cos + z sin, z' = -x sin + z cos
      out.push({ x: origin.x + lx * c + lz * s, z: origin.z - lx * s + lz * c, r: CELL_R });
    }
  }
  return out;
}
