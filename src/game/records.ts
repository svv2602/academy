/**
 * Her own record in the games of motion (the customer's «подходит» of 2026-12-20 on the table of the records): the best of
 * each play kept in the save, a word of the cat and two stars when she beats it - on any play, the first of the day or
 * not - and a caption before a play «Твій рекорд — …». Nothing is timed and nothing is taken: a play under the record
 * changes nothing. The leap of the sky keeps its own record (src/worlds/sky/leap.ts, `Save.leap.best`) and is not here.
 *
 *   - `cat`: the catch-up with the cat (src/worlds/fairy/cat-race-play.ts) - how many times the cat caught her in a run
 *     played to its end; fewer is better;
 *   - `jelly`: the trampoline of the Sweet Land - the most bounces of the highest level one after another; more is better;
 *   - `dolphin`: the chase with the dolphin - how many times the dolphin caught up with her in the second half of a play
 *     played to its end; fewer is better;
 *   - `flower`, `leaf`: the flights through rings (the star flower of the first world, the leaf of the forest) - the rings
 *     caught in one flight; more is better.
 *
 * The first play of all is no record (nothing to beat), the same number again is not either - as the leap's.
 */
import type { Save } from '../core/save';
import { tf } from '../ui/strings';

export const RECORD_KEYS = ['cat', 'jelly', 'dolphin', 'flower', 'leaf'] as const;
export type RecordKey = (typeof RECORD_KEYS)[number];

/** Which way a record goes: fewer catches, more of the rest. */
export const FEWER: Readonly<Record<RecordKey, boolean>> = { cat: true, jelly: false, dolphin: true, flower: false, leaf: false };
/** The stars of a new record (every one, not once a day). */
export const RECORD_STARS = 2;
/** The highest number kept (the save mends a bigger one away). */
export const RECORD_MAX = 999;

/** Her best of `key`, undefined - none yet. */
export const recordOf = (s: Pick<Save, 'records'>, key: RecordKey): number | undefined => s.records?.[key];

/** Whether `v` beats the best (none: no record). */
export function beats(key: RecordKey, best: number | undefined, v: number): boolean {
  if (best === undefined) return false;
  return FEWER[key] ? v < best : v > best;
}

/**
 * A play of `key` ended with `v`: the best kept (the first play sets it), true - a new record. A number that is not a
 * whole one from 0 to RECORD_MAX changes nothing.
 */
export function noteRecord(s: Pick<Save, 'records'>, key: RecordKey, v: number): boolean {
  if (!Number.isInteger(v) || v < 0 || v > RECORD_MAX) return false;
  const best = recordOf(s, key);
  const record = beats(key, best, v);
  if (best === undefined || record) s.records = { ...s.records, [key]: v };
  return record;
}

/**
 * The caption before a play (not spoken; src/ui/strings.ts `rec_try_*`): her best and the call to beat it; null - no best
 * yet. `of` - the rings of a flight. The number stands after a colon - no word agrees with it (Ukrainian forms of numbers).
 */
export function recordCaption(s: Pick<Save, 'records'>, key: RecordKey, of = 0): string | null {
  const best = recordOf(s, key);
  if (best === undefined) return null;
  if (FEWER[key]) return tf('rec_try_fewer', { n: best });
  return key === 'jelly' ? tf('rec_try_more', { n: best }) : tf('rec_try_rings', { n: best, of });
}
