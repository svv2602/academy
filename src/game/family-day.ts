/**
 * What she has done today, for the praise at home (the parents' plan of 2026-12-14; src/worlds/glade/family.ts): the
 * counts of the game as the day began (`save.family`, marked at the day's first "Play", ./stops.ts) against those of
 * now - and, once she has been praised, against those of that moment. The answers of a day are kept by day
 * (`save.skillDays`). The great deeds - a world passed, a picture put together - are counted beyond a day. Pure.
 */
import type { Save } from '../core/save';
import { JOURNEY } from './home-day';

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

const answersOf = (save: Save, day: string) => Object.values(save.skillDays?.[day] ?? {}).reduce((s, a) => ({ n: s.n + a.n, ok: s.ok + a.ok }), { n: 0, ok: 0 });

/** What was done since the day began, or since she was last praised on it. */
export function deedsOf(save: Save, day: string): FamilyDeeds {
  const mark = save.family?.day === day ? save.family : null, now = familyCounts(save);
  const all = answersOf(save, day), n = all.n - (mark?.n ?? 0), ok = all.ok - (mark?.ok ?? 0);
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

/** She is praised: what was done up to now is not praised again. */
export function notePraised(save: Save, day: string): void {
  if (!save.family) return;
  save.family = { ...save.family, day, ...familyCounts(save), ...answersOf(save, day), praised: true };
}

/** The great deeds the save holds: `world:<id>` - a world of the way passed; `picture:<id>` - its picture put together. */
export function greatDeeds(save: Save): string[] {
  const worlds = save.worlds ?? {};
  return [
    ...JOURNEY.filter((w) => worlds[w]?.final).map((w) => `world:${w}`),
    ...Object.keys(worlds).filter((w) => worlds[w]?.flags?.easel === true).map((w) => `picture:${w}`),
  ];
}

/**
 * Counts the great deeds new since the last look; the newest is due for praise, any other is taken as praised. A save
 * with no memory of them yet: all it holds were done long ago and none is due. True: the save has changed.
 */
export function noteGreat(save: Save): boolean {
  const now = greatDeeds(save), log = save.familyLog;
  if (!log) { save.familyLog = { seen: now }; return true; }
  const fresh = now.filter((id) => !log.seen.includes(id));
  if (!fresh.length) return false;
  log.seen.push(...fresh);
  log.due = fresh[fresh.length - 1];
  return true;
}
