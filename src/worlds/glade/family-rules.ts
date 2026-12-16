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
  | 'mom_praise_again' | 'dad_praise_again' | 'mom_great_world' | 'dad_great_world' | 'mom_great_picture' | 'dad_great_picture'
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

/** The praises of a deed, the rarer the deed the sooner it is named; a task not got at once is praised for the trying. */
const PRAISE: readonly [keyof FamilyDeeds, FamilyKey][] = [
  ['help', 'mom_praise_help'], ['find', 'mom_praise_find'], ['crop', 'dad_praise_crop'], ['many', 'mom_praise_stars'],
  ['mistake', 'mom_praise_mistake'], ['busy', 'dad_praise_tried'], ['task', 'dad_praise_task'],
];

/** Mum and dad take turns: the one who did not praise last. */
export const praiser = (last: Who | undefined): Who => (last === 'mom' ? 'dad' : 'mom');

/**
 * One praise as she comes home - never a count and never a comparison. The first of the day names a deed `who` has a
 * line for; with none of theirs, and at every later coming with something new, they ask for the news. Null - nothing new.
 */
export function praiseOf(d: FamilyDeeds, who: Who, first: boolean): FamilyKey | null {
  const done = PRAISE.filter(([deed]) => d[deed]);
  if (!done.length) return null;
  return (first ? done.find(([, key]) => whoOf(key) === who)?.[1] : undefined) ?? `${who}_praise_again`;
}

/** A world passed or a picture put together (src/game/family-day.ts `greatDeeds`): both speak of it, mum first. */
export const greatLines = (id: string): FamilyKey[] =>
  (id.startsWith('world:') ? ['mom_great_world', 'dad_great_world'] : ['mom_great_picture', 'dad_great_picture']);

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
