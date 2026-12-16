/**
 * The magic board as homework (the customer's plan of 2026-12-11, item 4: «Доска в хабе — домашка»): the cat advises one
 * skill a day - the weakest by her last answers (`recentShare`, the measure every replay picks by, src/game/planner.ts),
 * or, with none weak, the one played longest ago - and a session of it played to its end is the day's homework done. A
 * run of days at the board (`trainDays`, src/game/trainer.ts: a day with a session played to its end) brings the rare
 * pieces of a home (src/game/build/pieces.ts RARE_SHAPES) at STREAK_STEPS days, one each (the customer's «3, 5 и 7
 * дней»): the next one is owed by the count of those given, so a run broken takes nothing back, and the next run leads
 * to the next piece. A piece given is hers for good (`save.parts`, as a gift of a world), at most one a day.
 */
import type { Save } from '../core/save';
import { RARE_SHAPES, type RareShape } from './build/pieces';
import { give } from './gifts';
import { WEAK_SHARE, recentShare } from './planner';
import { LEVELS, levelFor, type SkillId } from './skills';
import { trainDays, trainSkills } from './trainer';

/** The days in a row that bring the rare pieces, in their order (the customer 2026-12-11: «3, 5 и 7 дней»). */
export const STREAK_STEPS = [3, 5, 7] as const;
/** The rare pieces in the order they come: the star window, the clock, the chandelier (the customer: «Окно, часы, люстра»). */
export const STREAK_PIECES: readonly RareShape[] = RARE_SHAPES;

/** How many tasks ago `skill` was last recorded (save.recentSkills); a skill not in the ring - longest ago of all. */
const ago = (save: Save, skill: SkillId) => {
  const ring = save.recentSkills ?? [], i = ring.lastIndexOf(skill);
  return i < 0 ? Infinity : ring.length - 1 - i;
};

/** How far up its ladder the child is in `skill`, 0 (the lowest level) to 1 (the top one). */
const climbed = (save: Save, skill: SkillId): number => { const [lo, hi] = LEVELS[skill]; return hi > lo ? (levelFor(save, skill) - lo) / (hi - lo) : 0; };
/** From this far up the ladder a skill is easy for her: a session of it is no homework (the customer 2026-12-16: counting advised with adding and taking away well in hand). */
export const AHEAD = 0.5;
/** The skills each skill is the easy first step of: counting is the way to adding and taking away. */
const STEP_TO: Readonly<Partial<Record<SkillId, readonly SkillId[]>>> = { count: ['add', 'sub'] };
/** Whether a session of `skill` is easy for her now: she is well up its own ladder, or up the ladder of a skill it leads to. */
export const easyForHer = (save: Save, skill: SkillId): boolean => climbed(save, skill) >= AHEAD || (STEP_TO[skill] ?? []).some((k) => climbed(save, k) >= AHEAD);

/**
 * The skill the cat advises on `day`: the one advised earlier that day, while the board still has it; else the weakest by
 * its last answers (below WEAK_SHARE, the lowest share), else the one played longest ago; of skills alike, the first in
 * the board's order. Kept in the save for the day: it does not change under her as she plays. Null - the board has none.
 */
export function adviceOf(save: Save, day: string): SkillId | null {
  const skills = trainSkills(save);
  if (!skills.length) return null;
  const kept = save.homework?.advice;
  if (kept?.day === day && (skills as string[]).includes(kept.skill)) return kept.skill as SkillId;
  const weak = skills.filter((k) => { const v = recentShare(save, k); return v !== null && v < WEAK_SHARE; });
  const low = Math.min(...weak.map((k) => recentShare(save, k)!));
  // with none weak: the skills that are not easy for her yet (all of them, if all are)
  const room = skills.filter((k) => !easyForHer(save, k));
  const pool = weak.length ? weak.filter((k) => recentShare(save, k) === low) : room.length ? room : skills;
  const far = Math.max(...pool.map((k) => ago(save, k)));
  const skill = pool.find((k) => ago(save, k) === far)!;
  save.homework = { ...save.homework, advice: { day, skill } };
  return skill;
}

/** Whether the day's homework is done: a session of the skill advised on `day` played to its end that day. */
export const homeworkDone = (save: Pick<Save, 'homework'>, day: string): boolean => save.homework?.done === day;

/**
 * A session of `skill` played to its end on `day`: true when it was the day's advice and the homework was not done yet
 * (the cat's word of it is said then, once a day).
 */
export function markHomework(save: Save, skill: SkillId, day: string): boolean {
  const a = save.homework?.advice;
  if (!a || a.day !== day || a.skill !== skill || homeworkDone(save, day)) return false;
  save.homework = { ...save.homework, done: day };
  return true;
}

/** The rare pieces given so far, in their order. */
export const piecesGiven = (save: Pick<Save, 'homework'>): readonly string[] => save.homework?.given ?? [];

/**
 * After a session played to its end on `day` (the days in a row already moved by it, `trainReward`): the rare piece the
 * run has earned, given - into `save.parts` and `homework.given` - or null. The next piece is the first not given yet;
 * it comes once the run reaches its step of STREAK_STEPS; none on a day one was given already (a run long before this
 * came is paid one a day).
 */
export function streakPiece(save: Save, day: string): RareShape | null {
  const given = piecesGiven(save), next = STREAK_PIECES.find((k) => !given.includes(k));
  if (!next) return null;
  const step = STREAK_STEPS[STREAK_PIECES.indexOf(next)];
  if (trainDays(save, day) < step || save.homework?.givenDay === day) return null;
  give(save, { part: next });
  save.homework = { ...save.homework, given: [...given, next], givenDay: day };
  return next;
}
