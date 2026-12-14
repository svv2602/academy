/**
 * What mum and dad say at home (the parents' plan of 2026-12-14; ./family.ts): which line for a deed of the day, for
 * the board's homework, for where to go next, in their turns. Nothing of three.js or the game: tested alone.
 */
import type { FamilyDeeds } from '../../game/family-day';
import type { JourneyWorld } from '../../game/home-day';

export const HELLO = ['mom_hello_1', 'dad_hello_1', 'mom_hello_2', 'dad_hello_2'] as const;
export const BYE = ['mom_bye_supper', 'dad_bye_trip', 'mom_bye_care', 'dad_bye_wait'] as const;
export type FamilyKey =
  | (typeof HELLO)[number] | (typeof BYE)[number]
  | 'mom_praise_help' | 'mom_praise_find' | 'mom_praise_stars' | 'dad_praise_crop' | 'dad_praise_task' | 'dad_praise_tried' | 'mom_praise_mistake'
  | 'mom_board_wait' | 'dad_board_done' | 'mom_board_play'
  | 'dad_go_fairy' | 'dad_go_forest' | 'mom_go_sea' | 'mom_go_sweet' | 'dad_go_sky' | 'mom_go_cat'
  | 'dad_water' | 'mom_tea' | 'dad_fence'
  | 'mom_day_hello' | 'dad_day_hello' | 'dad_where' | 'mom_where'
  | 'dad_again_fairy' | 'dad_again_forest' | 'mom_again_sea' | 'mom_again_sweet' | 'dad_again_sky'
  | 'dad_supper_how' | 'mom_supper_sit';

export type Who = 'mom' | 'dad';
/** Her family as the game's characters are listed (./voices.ts gives each a voice). */
export const FRIENDS = [{ id: 'mom', emoji: '👩' }, { id: 'dad', emoji: '👨' }] as const;
export const whoOf = (key: FamilyKey): Who => (key.startsWith('mom_') ? 'mom' : 'dad');

/**
 * The praise of the day's first coming home: one deed, never a count and never a comparison. The rarer the deed, the
 * sooner it is named; a task not got at once is praised for the trying. Null - nothing done yet today.
 */
export function praiseOf(d: FamilyDeeds): FamilyKey | null {
  if (d.help) return 'mom_praise_help';
  if (d.find) return 'mom_praise_find';
  if (d.crop) return 'dad_praise_crop';
  if (d.many) return 'mom_praise_stars';
  if (d.mistake) return 'mom_praise_mistake';
  if (d.busy) return 'dad_praise_tried';
  if (d.task) return 'dad_praise_task';
  return null;
}

/** The board's homework: a reminder while it waits, praise once it is done; none while the board has nothing to give. */
export function boardLine(board: 'none' | 'waits' | 'done', turn: number): FamilyKey | null {
  if (board === 'none') return null;
  if (board === 'waits') return 'mom_board_wait';
  return turn % 2 ? 'mom_board_play' : 'dad_board_done';
}

/** The worlds with a line of their own, in the order of the way through them. */
export const GO = { fairy: 'dad_go_fairy', forest: 'dad_go_forest', sea: 'mom_go_sea', sweet: 'mom_go_sweet', sky: 'dad_go_sky' } as const satisfies Record<string, FamilyKey>;

/** Where to go: a world she has been to and not finished, in turns; none left - the cat knows. `pointer`, not a task. */
export function goLine(worlds: Readonly<Record<string, { final?: boolean } | undefined>>, turn: number): FamilyKey {
  const left = (Object.keys(GO) as (keyof typeof GO)[]).filter((w) => worlds[w] && !worlds[w]!.final);
  return left.length ? GO[left[turn % left.length]] : 'mom_go_cat';
}

/** What each is busy with: by the day of the month, so tomorrow differs; its word when she taps them at it. */
export interface Doing { mom: 'sit' | 'tea'; dad: 'water' | 'fix' }
export const doingOf = (dayOfMonth: number): Doing => (dayOfMonth % 2 ? { mom: 'sit', dad: 'water' } : { mom: 'tea', dad: 'fix' });
export const lifeLine = (who: Who, d: Doing): FamilyKey => (who === 'mom' ? 'mom_tea' : d.dad === 'water' ? 'dad_water' : 'dad_fence');

/** A journey begun and not finished, named in the morning. */
export const AGAIN = { fairy: 'dad_again_fairy', forest: 'dad_again_forest', sea: 'mom_again_sea', sweet: 'mom_again_sweet', sky: 'dad_again_sky' } as const satisfies Record<JourneyWorld, FamilyKey>;

/**
 * The morning at home, in its order: a greeting, where to today (a begun journey is named instead), and the board's
 * homework while it waits. Mum and dad take turns by the day of the month.
 */
export function morningLines(dayOfMonth: number, onward: string | undefined, boardWaits: boolean): FamilyKey[] {
  const odd = dayOfMonth % 2 === 1;
  const where: FamilyKey = onward && onward in AGAIN ? AGAIN[onward as JourneyWorld] : odd ? 'dad_where' : 'mom_where';
  return [odd ? 'mom_day_hello' : 'dad_day_hello', where, ...(boardWaits ? ['mom_board_wait' as const] : [])];
}
