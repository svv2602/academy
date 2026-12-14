/**
 * The numbers of a word problem no harder than her addition and subtraction (the customer's «Не выше сложения» of
 * 2026-12-15): the skill «Задачі» (`problems`) climbs on its own and fast (a level a clean answer, ../skills.ts
 * `climbs`), and its stories went on to crossing a ten while «Додавання» and «Віднімання» were still at sums to 8. Its
 * level still picks what kind of story it is (one action, a number too many, two actions); the numbers in it keep to
 * the ladder of `add` for a sum and of `sub` for a difference (./add.ts and ./sub.ts MAX: 5, 8, 10, then 20 without
 * crossing a ten, then 20). The counters of the skills are not touched.
 *
 * Used by every maker of such a task: the funny word problems (./riddle.ts, the residents' own stories of
 * ../own-tale.ts and the problem of the day of ../riddle-day.ts), the orders of the building (./jobs.ts) and the
 * tasks of her plot (./plot-jobs.ts).
 */
import { levelFor } from '../skills';
import type { Save } from '../../core/save';

/** What one action may hold: every number and every sum on the way up to `max`; `cross` - passing a ten (8 + 5, 13 − 6). */
export interface NumberCap { max: number; cross: boolean }
/** The caps of a sum and of a difference. */
export interface NumberCaps { add: NumberCap; sub: NumberCap }
/** A number of a task: its sign in the example, and whether it is the number too many (read, not counted). */
export interface CapTerm { n: number; sign: 1 | -1; extra?: boolean }

/** The cap of a level of the ladder to 20 (the same for `add` and `sub`): 5, 8, 10, 20 without crossing a ten, 20. */
export function capOfLevel(level: number): NumberCap {
  if (level <= 1) return { max: 5, cross: false };
  if (level === 2) return { max: 8, cross: false };
  if (level === 3) return { max: 10, cross: false };
  if (level === 4) return { max: 20, cross: false };
  return { max: 20, cross: true };
}

/** Her caps now, from the levels of «Додавання» and «Віднімання» (as a parent fixed them, or as they climbed). */
export const capsOf = (s: Save): NumberCaps => ({ add: capOfLevel(levelFor(s, 'add')), sub: capOfLevel(levelFor(s, 'sub')) });

/** No cap: the numbers of the first class, as before. */
export const NO_CAPS: NumberCaps = { add: { max: 20, cross: true }, sub: { max: 20, cross: true } };

/** Whether going from `a` to `b` passes a ten: a multiple of ten lies strictly between them (7 + 3 and 10 − 4 reach one). */
export const crosses = (a: number, b: number): boolean => {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return Math.ceil((lo + 1) / 10) * 10 < hi;
};

/**
 * Whether the numbers keep to the caps: of a sum (any `+`) and of a difference (any `−`), the stricter where both;
 * every number of the task (the one too many as well) and every sum on the way at most its `max`, and no step passing
 * a ten unless its cap lets it.
 */
export function fitsCaps(terms: readonly CapTerm[], caps: NumberCaps): boolean {
  const counted = terms.filter((t) => !t.extra);
  const plus = counted.length === 1 || counted.slice(1).some((t) => t.sign > 0), minus = counted.some((t) => t.sign < 0);
  const max = Math.min(...[...(plus ? [caps.add] : []), ...(minus ? [caps.sub] : [])].map((c) => c.max));
  if (terms.some((t) => t.n > max)) return false;
  let sum = counted[0]?.n ?? 0;
  for (const t of counted.slice(1)) {
    const next = sum + t.sign * t.n;
    if (next < 0 || next > max) return false;
    if (crosses(sum, next) && !(t.sign > 0 ? caps.add : caps.sub).cross) return false;
    sum = next;
  }
  return true;
}
