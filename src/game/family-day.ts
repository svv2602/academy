/**
 * What she has done today, for the praise at home (the parents' plan of 2026-12-14; src/worlds/glade/family.ts): the
 * counts of the game as the day began (`save.family`, marked at the day's first "Play", ./stops.ts) against those of
 * now. The tasks solved need no mark: the answers of a day are kept by day (`save.skillDays`). Pure.
 */
import type { Save } from '../core/save';

/** The day's mark: the counts as it began, and what mum and dad have said on it. */
export interface FamilyMark {
  day: string; star: number; crops: number; finds: number; steps: number;
  /** A deed of the day was praised; the board's homework was spoken of. */
  praised?: true; board?: true;
}

export interface FamilyDeeds {
  /** A resident was helped, a find taken, stars gathered, a crop picked, a task solved, a task not got at once, many tasks. */
  help: boolean; find: boolean; many: boolean; crop: boolean; task: boolean; mistake: boolean; busy: boolean;
}

const sum = (o: unknown) => Object.values((o && typeof o === 'object' ? o : {}) as Record<string, unknown>).reduce<number>((n, v) => n + (typeof v === 'number' && v > 0 ? v : 0), 0);

export function familyCounts(save: Save): { star: number; crops: number; finds: number; steps: number } {
  const worlds = Object.values(save.worlds ?? {});
  return {
    star: save.stars,
    crops: sum((save.worlds?.glade as unknown as { crops?: unknown } | undefined)?.crops),
    finds: worlds.reduce((n, w) => n + (Array.isArray(w.found) ? w.found.length : 0), 0),
    steps: worlds.reduce((n, w) => n + sum(w.quests), 0),
  };
}

/** The day's mark, made now if the save has none of `day`. True: made (the save is to be written). */
export function markFamilyDay(save: Save, day: string): boolean {
  if (save.family?.day === day) return false;
  save.family = { day, ...familyCounts(save) };
  return true;
}

export function deedsOf(save: Save, day: string): FamilyDeeds {
  const mark = save.family?.day === day ? save.family : null, now = familyCounts(save);
  const answers = Object.values(save.skillDays?.[day] ?? {});
  const n = answers.reduce((s, a) => s + a.n, 0), ok = answers.reduce((s, a) => s + a.ok, 0);
  return {
    help: !!mark && now.steps > mark.steps,
    find: !!mark && now.finds > mark.finds,
    many: !!mark && now.star >= mark.star + 3,
    crop: !!mark && now.crops > mark.crops,
    task: n > 0,
    mistake: n > ok,
    busy: n >= 5,
  };
}
