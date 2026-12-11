/**
 * Where the babies saved in «Заповідник» live on «Моя галявина» (PLAY-69; src/game/rescued.ts), with nothing of three.js:
 * tested alone (./baby-homes.test.ts). Each has its place east of the plot, off what is kept, clear of the guests', the
 * pets' and each other's places; a pen on the ground of a plot (src/game/build/pieces.ts PEN_SHAPES) takes up to three
 * of them, in the order saved, the first pen first - they sit in it. Nothing is kept: it follows from the plot.
 */
import { pieces, type Grid } from '../../game/build/grid';
import { shapeOf } from '../../game/build/pieces';
import { BABY_IDS, PEN_HOLDS, PEN_KIND } from '../../game/rescued';
import { cellWorld } from './houses';
import { RADIUS, kept } from './layout';
import { PET_CLEAR, PET_EDGE, homeOf } from './pet-homes';
import { PETS } from '../../game/pets';
import { HOMES } from './visitor-rules';

export interface Spot2 { x: number; z: number }
/** The babies' own places: a little group east of the plot, facing west (towards the way). */
export const BABY_HOMES: Readonly<Record<string, Spot2>> = {
  leveret: { x: 11.5, z: -6.5 }, marmot: { x: 13.5, z: -4.5 }, gull: { x: 11.5, z: -2.5 }, fennec: { x: 14, z: -8.5 }, seal: { x: 14.5, z: -1.5 },
};
/** m: the babies' places keep this from each other (smaller than pets: they are little and stay together). */
export const BABY_GAP = 1.6;
/** m from a pen's middle a baby sits in it: three of them, round its middle. */
const IN_PEN: readonly Spot2[] = [{ x: -0.2, z: -0.12 }, { x: 0.2, z: -0.12 }, { x: 0, z: 0.2 }];

/** The pens on the ground of a plot: the middles of their cells in the world (`at` - the plot's middle, not the first's). */
export const pensOf = (g: Grid, at?: Spot2): Spot2[] => pieces(g).filter((p) => p.f === 0 && shapeOf(p.piece.kind) === PEN_KIND).map((p) => cellWorld(p.x, p.z, at));

/** Where each baby saved sits now: up to three in each pen in turn, the others at their own places. */
export function seatsOf(babies: readonly string[], pens: readonly Spot2[]): Record<string, Spot2 & { inPen: boolean }> {
  const out: Record<string, Spot2 & { inPen: boolean }> = {};
  babies.forEach((id, i) => {
    const pen = pens[Math.floor(i / PEN_HOLDS)];
    if (pen) { const o = IN_PEN[i % PEN_HOLDS]; out[id] = { x: pen.x + o.x, z: pen.z + o.z, inPen: true }; }
    else { const h = BABY_HOMES[id]; if (h) out[id] = { ...h, inPen: false }; }
  });
  return out;
}

/** What is wrong with the places (empty: nothing) - for the test. */
export function babyHomeProblems(): string[] {
  const out: string[] = [];
  for (const id of BABY_IDS) {
    const h = BABY_HOMES[id];
    if (!h) { out.push(`${id}: no place of its own`); continue; }
    if (Math.hypot(h.x, h.z) > RADIUS - PET_EDGE) out.push(`${id}: too near the meadow's edge`);
    if (kept(h.x, h.z, PET_CLEAR)) out.push(`${id}: on the plot, at a wicket or on a way`);
    for (const [g, at] of Object.entries(HOMES)) if (Math.hypot(at.x - h.x, at.z - h.z) < PET_CLEAR) out.push(`${id}: by the ${g}'s place`);
    for (const p of PETS) { const at = homeOf(p.id); if (Math.hypot(at.x - h.x, at.z - h.z) < PET_CLEAR) out.push(`${id}: by the ${p.id}'s place`); }
    for (const o of BABY_IDS) if (o < id && BABY_HOMES[o] && Math.hypot(BABY_HOMES[o].x - h.x, BABY_HOMES[o].z - h.z) < BABY_GAP) out.push(`${id}: by the ${o}'s place`);
  }
  return out;
}
