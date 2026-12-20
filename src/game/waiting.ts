/**
 * What waits for her today (the customer's «подходит» of 2026-12-20: a reason to come back tomorrow): after the meeting of
 * «Грати» (src/ui/welcome.ts `meet`) the cat says ONE line of the most interesting thing waiting, in this order -
 *
 *   1. a crop ripe on a bed (the garden by the Tree, src/game/garden.ts; the beds of «Моя галявина»,
 *      src/worlds/glade/plot-rules.ts) - not in the hub, whose own word on entry tells of the garden already;
 *   2. a resident's request of the day (./errand-rule.ts): a world done whose errand of today is not done yet;
 *   3. a letter on the Sky Islands once the sky is done: none delivered today (the rule of src/worlds/sky/letter-rule.ts
 *      `letterDue`, read off its marks `letter_<island>` here - the shared code imports no world);
 *   4. the catch-up with the cat not played today (src/game/cat-race.ts; once a request in the first world is done);
 *   5. the funny word problem of the day not played (src/game/riddle-day.ts `riddleDayDue`);
 *   6. none of these: «Побʼємо сьогодні рекорд?» - only on a new day, with the star of the day.
 *
 * On a launch later the same day the first five take the place of the welcome back; none - the welcome back as before.
 * Pure: read off the save, never stored.
 */
import type { Save } from '../core/save';
import { DONE, errandMark } from './errand-rule';
import { anyRipe } from './garden';
import { marksOf } from './marks';
import { riddleDayDue } from './riddle-day';

export type WaitKey = 'wait_harvest' | 'wait_errand' | 'wait_letter' | 'wait_race' | 'wait_riddle' | 'wait_record';

/** The worlds whose residents ask an errand a day once the world is done (src/worlds/<id>/errands.ts). */
export const ERRAND_WORLDS: readonly string[] = ['fairy', 'forest', 'sea', 'sweet', 'sky', 'reserve'];

/**
 * Whether a world done has its errand of today still to take: the rule of ./errand-rule.ts `errandDue` - one a day, none
 * once an errand of the world is done today - read off the world's marks `errand_<id>` (the lists are the worlds' own:
 * the shared code imports no world).
 */
export function errandsWaiting(s: Save, day: string): boolean {
  return ERRAND_WORLDS.some((id) => {
    const ws = s.worlds?.[id];
    if (!ws?.final) return false;
    return !Object.entries(marksOf(ws)).some(([k, m]) => k.startsWith(errandMark('')) && m.v === DONE && m.day === day);
  });
}

/** The walkthrough's lever (`__game.waitToday`, ?debug only): held - no line of this list. The game never pulls it. */
export const waitingState: { held: boolean } = { held: false };

/** A bed of «Моя галявина» ripe today: grown its two steps, or one step and a later day comes to grow the second. */
function gladeRipe(s: Save, day: string): boolean {
  const beds = (s.worlds?.glade as { beds?: unknown } | undefined)?.beds;
  if (!beds || typeof beds !== 'object') return false;
  return Object.values(beds as Record<string, unknown>).some((b) => {
    if (!b || typeof b !== 'object') return false;
    const { steps, day: d } = b as { steps?: unknown; day?: unknown };
    if (typeof steps !== 'number') return false;
    return steps >= 2 || (steps >= 1 && typeof d === 'string' && day > d);
  });
}

/** The line of what waits today, or null. `world` - the world she comes into; `newDay` - the meeting of a new day. */
export function waitingKey(s: Save, day: string, world: string, newDay: boolean): WaitKey | null {
  if ((world !== 'hub' && anyRipe(s, day)) || gladeRipe(s, day)) return 'wait_harvest';
  if (errandsWaiting(s, day)) return 'wait_errand';
  const sky = s.worlds?.sky;
  if (sky?.final && !Object.entries(marksOf(sky)).some(([k, m]) => k.startsWith('letter_') && m.v === 'delivered' && m.day === day)) return 'wait_letter';
  const fairy = s.worlds?.fairy;
  const helped = !!fairy && Object.values(fairy.quests ?? {}).some((n) => (n ?? 0) > 0);
  if (helped && !(s.catRace?.paid !== undefined && s.catRace.paid >= day)) return 'wait_race';
  if (riddleDayDue(s, day)) return 'wait_riddle';
  return newDay ? 'wait_record' : null;
}
