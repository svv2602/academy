/**
 * Numbers to 100 (LEARN-44; the customer's «2 - ок» of 2026-12-06): what the generators of the numerical skills share on
 * levels 6-8 - 6 round tens (30 + 40), 7 to 100 without crossing a ten (34 + 5, 34 + 20), 8 crossing it (38 + 7, 45 - 8).
 * Such numbers are no things to draw one by one: a show draws a ten as a strip and a one as a dot (../taskviews/tens.ts).
 * Pure, as every generator: every choice comes from the `rng` given.
 */
import { randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';

/** The level from which the numbers of a task are tens and ones. */
export const TENS_FROM = 6;
/** The largest number of the ladder to 100. */
export const HUNDRED = 100;
/** Whether a task of `level` plays numbers to 100. */
export const isTens = (level: number) => level >= TENS_FROM;

/** A round ten of `lo`..`hi` tens: 10 * k. */
export const roundTen = (lo: number, hi: number, rng: Rng) => 10 * randInt(lo, hi, rng);
/** A two-digit number whose ones are `ones`..`onesTo`, of `lo`..`hi` tens. */
export const twoDigit = (lo: number, hi: number, ones: number, onesTo: number, rng: Rng) => 10 * randInt(lo, hi, rng) + randInt(ones, onesTo, rng);

/**
 * Up to `n` answer numbers around `correct` within 0..HUNDRED, sorted; `correct` is always among them. Round tens (level
 * 6) are answered among round tens - a 69 beside a 70 would give the round one away; on 7 and 8 the numbers a ten and a
 * one away, the mistakes of a child who mixes up tens and ones or counts one too far.
 */
export function tensChoices(rng: Rng, correct: number, level: number, n = 4) {
  const set = new Set([correct]);
  const steps = level === TENS_FROM ? [-10, 10, -20, 20, 30, -30] : [-1, 1, -10, 10, 2, -2, 11, -11];
  for (const d of shuffle(steps, rng)) { const v = correct + d; if (v >= 0 && v <= HUNDRED && set.size < n) set.add(v); }
  return [...set].sort((a, b) => a - b);
}
