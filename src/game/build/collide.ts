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
import { roleOf } from './pieces';

/** The kinds that stand in her way, by their role (./pieces.ts `roleOf`: the start of their id - a colour after it, `wall_blue` -
 * or a world shape's role: the log wall is a wall, the stump a bench). */
export const SOLID = ['wall', 'fence', 'lamp', 'bench', 'pethouse'];
/** The kinds that let her through whatever stands with them in the column. */
export const PASS = ['door'];
/** The radius of a circle of a solid cell and its offset from the cell's middle, m. */
export const CELL_R = 0.3, CELL_OFF = 0.2;

const isKind = (kind: string, of: readonly string[]) => of.includes(roleOf(kind));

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
export function circlesOf(g: Grid, origin: { x: number; z: number }, yaw = 0, open?: ReadonlySet<string>): { x: number; z: number; r: number }[] {
  const c = Math.cos(yaw), s = Math.sin(yaw), out: { x: number; z: number; r: number }[] = [];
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
