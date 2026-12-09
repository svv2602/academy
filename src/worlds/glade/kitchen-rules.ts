import type { Plant } from '../../game/build/plants';
import { cropsOf, take } from './harvest';

/**
 * The table's part in the life of the farm (the customer's word of 2026-12-09: «ок, делаем сразу все пункты по максимуму»;
 * building-and-farm-recommendations §3): at a table of her plot she cooks a treat from her crop - COOK_COST crops of the
 * store, the largest first - and treats a guest or a pet with it. The place keeps how many treats she has: `treats`, a
 * whole number up to TREATS_MAX (optional; anything else reads 0). Pure: tested alone.
 */
export const COOK_COST = 2, TREATS_MAX = 9;

/** The treats she has (repaired in place: a value that is not a whole number 1..TREATS_MAX is dropped). */
export function treatsOf(ws: Record<string, unknown>): number {
  const n = ws.treats;
  if (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= TREATS_MAX) return n as number;
  delete ws.treats;
  return 0;
}

/** Whether a treat can be cooked now: COOK_COST crops in the store, and room for one more treat. */
export function canCook(ws: Record<string, unknown>): boolean {
  const n = Object.values(cropsOf(ws)).reduce((a, b) => a + (b ?? 0), 0);
  return n >= COOK_COST && treatsOf(ws) < TREATS_MAX;
}

/**
 * Cooks a treat: COOK_COST crops taken, each from the plant she has most of (ties: the order of the store), one treat more.
 * The plants taken; null - none cooked (nothing changes).
 */
export function cook(ws: Record<string, unknown>): Plant[] | null {
  if (!canCook(ws)) return null;
  const used: Plant[] = [];
  for (let i = 0; i < COOK_COST; i++) {
    const crops = cropsOf(ws);
    const most = (Object.entries(crops) as [Plant, number][]).sort((a, b) => b[1] - a[1])[0][0];
    take(ws, most);
    used.push(most);
  }
  ws.treats = treatsOf(ws) + 1;
  return used;
}

/** Takes a treat to give (a guest or a pet eats it); false - she has none. */
export function eatTreat(ws: Record<string, unknown>): boolean {
  const n = treatsOf(ws);
  if (n < 1) return false;
  if (n === 1) delete ws.treats; else ws.treats = n - 1;
  return true;
}
