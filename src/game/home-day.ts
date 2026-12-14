/**
 * A new day begins at home (the customer 2026-12-14: «может начинать игру из домика родителей…», «ок - делаем»): the
 * first launch of a day opens her family's room on «Моя галявина» (./home-start.ts), mum and dad greet her, and a
 * journey she has begun and not finished is offered at the door («Продовжити»). Pure: read by the launch (src/main.ts)
 * and by the home's scenes (src/worlds/glade/family.ts).
 */
import type { Save } from '../core/save';

/** The worlds of the journey, in the order of the way through them. */
export const JOURNEY = ['fairy', 'forest', 'sea', 'sweet', 'sky'] as const;
export type JourneyWorld = (typeof JOURNEY)[number];

/** No morning at home was had on `day` yet (a new game is one too). */
export const homeMorning = (save: Save, day: string): boolean => save.home?.day !== day;

/** A journey begun and not finished: the one where she stopped, else the first of them; none - null. */
export function onwardOf(save: Save): JourneyWorld | null {
  const open = (w: JourneyWorld) => !!save.worlds?.[w] && !save.worlds[w].final;
  return JOURNEY.find((w) => w === save.lastWorld && open(w)) ?? JOURNEY.find(open) ?? null;
}

/** The morning of `day` at home, as the launch opens it (before `lastWorld` becomes the glade). */
export function beginHomeDay(save: Save, day: string): void {
  const onward = onwardOf(save);
  save.home = { day, ...(onward ? { onward } : {}), ...(save.played ? {} : { first: true as const }) };
}
