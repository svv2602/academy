/**
 * The flowerbeds of «Моя галявина» growing by the days of her visits (PLAY-66), with nothing of three.js or the game:
 * tested alone (./flower-rules.test.ts). A flowerbed is a piece of the building (src/game/build/pieces.ts 'flowerbed',
 * five flowers as it is put); it grows fuller and taller a step on her first visit of each new day, up to FLOWER_STEPS.
 *
 * The clock: a day later than the bed's last step gives one step however many days passed (the clock put forward gives
 * one step, as a real day does); a day earlier (the clock put back) gives nothing and takes nothing - the bed keeps its
 * steps and its day, and grows again on the first day after that one. Nothing ever withers (LEARN-14).
 *
 * Kept as the place's optional field `worlds.glade.flowers` = { "x,z,f": { steps, day } } (a cell and its floor: a
 * flowerbed may stand on a floor). A damaged field, or a damaged entry, reads as a bed just put.
 */

/** The steps a flowerbed grows past the one as put: fuller (1), then fuller and taller (2). */
export const FLOWER_STEPS = 2;
/** A flowerbed as the place keeps it: the steps it grew, the day (YYYY-MM-DD, src/game/playtime.ts dayKey) of the last. */
export interface FlowerState { steps: number; day: string }
/** Where a flowerbed stands: its cell and its floor in the column. */
export interface FlowerCell { x: number; z: number; f: number }

export const flowerKey = (c: FlowerCell): string => `${c.x},${c.z},${c.f}`;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The flowerbeds of the place's part of the save (`ws.flowers`), made sound: what is broken goes, a bed keeps its cell. */
export function readFlowers(ws: Record<string, unknown>): Record<string, FlowerState> {
  const raw = ws.flowers;
  const out: Record<string, FlowerState> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (!/^\d+,\d+,\d+$/.test(k) || !v || typeof v !== 'object') continue;
      const { steps, day } = v as Partial<FlowerState>;
      if (typeof day !== 'string' || !DAY.test(day)) continue;
      out[k] = { steps: Number.isInteger(steps) ? Math.min(FLOWER_STEPS, Math.max(0, steps as number)) : 0, day };
    }
  }
  ws.flowers = out;
  return out;
}

/** Her first visit of the day `today`: each bed whose last step was on an earlier day grows a step. True if any did. */
export function growFlowers(flowers: Record<string, FlowerState>, today: string): boolean {
  let grew = false;
  for (const b of Object.values(flowers)) {
    if (today <= b.day) continue;
    b.day = today;
    if (b.steps < FLOWER_STEPS) { b.steps++; grew = true; }
  }
  return grew;
}

/** The next day, for the walkthrough's lever: every bed a step on (one at the top stays there), its day today. */
export function nextFlowerDay(flowers: Record<string, FlowerState>, today: string): void {
  for (const b of Object.values(flowers)) { b.steps = Math.min(FLOWER_STEPS, b.steps + 1); b.day = today; }
}

/**
 * The beds as the plot stands now (`cells`: where its flowerbeds are): a new one is put as it is, on `today`; one taken
 * away is forgotten. True if anything changed.
 */
export function syncFlowers(flowers: Record<string, FlowerState>, cells: readonly FlowerCell[], today: string): boolean {
  const now = new Set(cells.map(flowerKey));
  let changed = false;
  for (const k of Object.keys(flowers)) if (!now.has(k)) { delete flowers[k]; changed = true; }
  for (const k of now) if (!flowers[k]) { flowers[k] = { steps: 0, day: today }; changed = true; }
  return changed;
}
