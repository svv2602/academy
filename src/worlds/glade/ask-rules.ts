import { edgePieces, edgePlace, type Edges } from '../../game/build/edges';
import { isBed, pieces, type Grid } from '../../game/build/grid';
import { roleOf } from '../../game/build/pieces';
import { roofsOf } from '../../game/build/roof';
import type { AskKind } from '../../game/glade-plot';
import type { Plant } from '../../game/build/plants';
import { ASKS } from './ask-list';
import { cropsOf } from './harvest';
import { VUSHKO_LAST, vushkoOf, type AskState } from './vushko-rules';

/**
 * What Вушко asks for once he lives in his burrow (./vushko-rules.ts, his fourth step): seven things in order (./ask-list.ts),
 * then only a carrot. They come in the place of the nameless orders of the building (src/game/job-offer.ts, through the
 * seam src/game/glade-plot.ts): the count solved makes the ask hers, and it is done by what stands on the plots. The first
 * is due on a day later than his last step's start, each next on a day later than the last one done; an ask that is hers
 * waits as long as she likes. Days missed or clocks put back change nothing and take nothing.
 *
 * Kept in `vushko.ask = { n, day, on?, base? }` (optional): `base` - how many such pieces stood as she took the ask; the
 * ask is done with `n` over it. A piece of before taken away takes the mark down with it, so building anew counts. Pure:
 * tested alone (./ask-rules.test.ts).
 */
export interface Ask { kind: AskKind; n: number }
const nextOf = (done: number): Ask => ASKS[done] ?? ASKS[0];

/** Whether he has settled: from then on no nameless order comes. */
export const settled = (ws: Record<string, unknown>): boolean => vushkoOf(ws)?.step === VUSHKO_LAST;
/** The state of his asks; nothing asked yet - from the day of his last step (not written). Null - not settled. */
function stateOf(ws: Record<string, unknown>): AskState | null {
  const v = vushkoOf(ws);
  return v?.step === VUSHKO_LAST ? v.ask ?? { n: 0, day: v.day } : null;
}
/** How many asks are done: his things by the burrow. */
export const asksDone = (ws: Record<string, unknown>): number => stateOf(ws)?.n ?? 0;
/** The ask due on `today`, null - none (one is hers already, or the last was done today or later). */
export function askDue(ws: Record<string, unknown>, today: string): Ask | null {
  const a = stateOf(ws);
  return a && !a.on && today > a.day ? nextOf(a.n) : null;
}
/** The ask that is hers now. */
export function askOn(ws: Record<string, unknown>): Ask | null {
  const a = stateOf(ws);
  return a?.on ? nextOf(a.n) : null;
}
/** The ask becomes hers: `standing` - how many of its pieces she has. */
export function takeAsk(ws: Record<string, unknown>, standing: number): void {
  const v = vushkoOf(ws), a = stateOf(ws);
  if (!v || !a || a.on) return;
  v.ask = { n: a.n, day: a.day, on: true, ...(nextOf(a.n).kind === 'carrot' ? {} : { base: standing }) };
}
/** `standing` of its pieces now: fewer than she had - the mark goes down with them. True - it did (to be written). */
export function lowerBase(ws: Record<string, unknown>, standing: number): boolean {
  const a = vushkoOf(ws)?.ask;
  if (a?.base === undefined || standing >= a.base) return false;
  a.base = standing;
  return true;
}
/** Whether the ask that is hers is built: enough stand over the mark (the carrot is fed, not built). */
export function askBuilt(ws: Record<string, unknown>, standing: number): boolean {
  const a = vushkoOf(ws)?.ask, on = askOn(ws);
  return !!on && a?.base !== undefined && standing >= a.base + on.n;
}
/** The ask that is hers is done on `today`: one more thing by his burrow, the next on a later day (clocks back - than the last one's). */
export function endAsk(ws: Record<string, unknown>, today: string): void {
  const v = vushkoOf(ws), a = v?.ask;
  if (!v || !a?.on) return;
  v.ask = { n: Math.min(ASKS.length, a.n + 1), day: today > a.day ? today : a.day };
}

/** A piece he asked for: where it stands (m from the plot's low corner), its name on the plot. */
export interface AskPlace { x: number; z: number; key: string }
/** The kinds an ask counts, every colour and world's form of the piece: a vane has a lantern's role and gives no light. */
const COUNTED: Readonly<Record<Exclude<AskKind, 'carrot' | 'house'>, (kind: string) => boolean>> = {
  path: (k) => roleOf(k) === 'path', beds: isBed, flowers: (k) => ['flowerbed', 'coralbed'].includes(roleOf(k)),
  lamp: (k) => roleOf(k) === 'lamp' && k !== 'vane', fence: (k) => roleOf(k) === 'fence',
};
/** The pieces of `kind` on a plot; a house - a door in the walls of a roofed room (src/game/build/roof.ts), by each door. */
export function askPlaces(kind: AskKind, grid: Grid, edges: Edges): AskPlace[] {
  if (kind === 'carrot') return [];
  const at = (p: ReturnType<typeof pieces>[number]): AskPlace => ({ x: p.x + 0.5, z: p.z + 0.5, key: `${p.x},${p.z},${p.f}` });
  if (kind !== 'house') return pieces(grid).filter((p) => COUNTED[kind](p.piece.kind)).map(at);
  const roofs = roofsOf(grid, edges), door = (k: string) => roleOf(k) === 'door';
  const inside = (x0: number, z0: number, x1: number, z1: number) => roofs.some((r) => x0 >= r.x0 && x1 <= r.x1 + 1 && z0 >= r.z0 && z1 <= r.z1 + 1);
  return [
    ...pieces(grid).filter((p) => door(p.piece.kind) && inside(p.x, p.z, p.x + 1, p.z + 1)).map(at),
    ...edgePieces(edges).filter(({ axis, i, j, piece }) => door(piece.kind) && (axis === 'x' ? inside(i, j, i, j + 1) : inside(j, i, j + 1, i)))
      .map(({ axis, i, j, f }) => { const p = edgePlace(edges, axis, i, j); return { x: p.x + edges.w / 2, z: p.z + edges.d / 2, key: `${axis}${i},${j},${f}` }; }),
  ];
}

/** Whether she has no way to a carrot: none in the store, no seed of one in her hands, none growing on either plot. */
export function noCarrot(ws: Record<string, unknown>, seeds: Partial<Record<Plant, number>>): boolean {
  const beds = [ws, ws.north as Record<string, unknown> | undefined].flatMap((f) => (f?.beds && typeof f.beds === 'object' ? Object.values(f.beds) : []));
  return !cropsOf(ws).carrot && !seeds.carrot && !beds.some((b) => (b as { plant?: unknown } | null)?.plant === 'carrot');
}
