/**
 * The tasks in breadth (LEARN-27, decision Q18): when the next task of a skill is one of them, and which.
 *
 * A child who solves the usual examples of the top level of addition or of take away cleanly is not given larger
 * numbers: she is given other kinds of example within the same twenty (`WIDE` of src/game/skills.ts - three addends, a
 * chain of two actions, comparing two examples, the missing number of a take away, a story in pictures). They come
 * where a conversation or a mysterious star was to give the usual example of the skill, every other time, so the usual
 * ones keep coming and keep telling the level.
 *
 * - On: the tasks of the skill are given on its top level (her own, or the one the parent fixed) and its run of clean
 *   solves is `WIDE_FROM` or longer. A level fixed below the top: none.
 * - Off again: a usual task with a mistake ends the run; so do two tasks in breadth in a row with two wrong answers or
 *   more (`recordTask`). Two usual tasks solved cleanly turn them on again.
 * - Every other time: the task after one in breadth is a usual one. What was given last is remembered for the session,
 *   by the save played, and is no part of the save.
 * - Which: one of the skill's kinds, by `rng`; not the kind given the last time, when the skill has another.
 *
 * The logic skills (LEARN-33): the number series, the patterns, sorting and putting together give the kinds of the pack
 * of the logic tasks (`WIDE_PACK` of src/game/skills.ts) by the same rule, while the pack is here (src/game/pack.ts) -
 * without it they have no kinds and give their usual tasks, as before. The first three give them two times of three -
 * two in breadth, then a usual one (`WIDE_ROW`; the customer's word of 2026-12-01: she solves the rows with no trouble).
 * A skill with two usual types (sorting: the odd one out and the baskets) gives them in the place of either.
 *
 * How a task in breadth is counted - it never moves the level - is the rule of `recordTask` (src/game/skills.ts).
 */
import type { Rng } from '../core/rng';
import { pick } from '../core/util';
import type { Save } from '../core/save';
import { LEVELS, WIDE, WIDE_PACK, levelFor, statOf, type SkillId } from './skills';
import { packType, type LogicType, type TaskType } from './tasks/types';
import { packHas } from './pack';

/** How many usual tasks of the top level solved cleanly in a row turn the tasks in breadth on. */
export const WIDE_FROM = 2;

/** The usual kinds of task of each skill that has tasks in breadth: one in breadth takes the place of those kinds only. */
const USUAL: Readonly<Record<keyof typeof WIDE | keyof typeof WIDE_PACK, readonly TaskType[]>> = {
  // the series plays the neighbours of a number on its top level 8 (BY_LEVEL of ./tasks/index.ts), the numbers in order below
  add: ['add'], sub: ['sub'], series: ['order', 'neighbors'], pattern: ['pattern'], classify: ['odd', 'sort'], assemble: ['puzzle'],
};
const usualOf = (skill: SkillId): readonly TaskType[] => (USUAL as Partial<Record<SkillId, readonly TaskType[]>>)[skill] ?? [];
/** How many tasks in breadth in a row a skill gives before a usual one; one where nothing is said. */
export const WIDE_ROW: Readonly<Partial<Record<SkillId, number>>> = { series: 2, pattern: 2, classify: 2 };
/** The kinds in breadth of a skill now: its own, and the kinds of the pack it gives that are here; none for a skill without them. */
export const wideKinds = (skill: SkillId): readonly TaskType[] => [
  ...((WIDE as Partial<Record<SkillId, readonly TaskType[]>>)[skill] ?? []),
  ...((WIDE_PACK as Partial<Record<SkillId, readonly LogicType[]>>)[skill] ?? []).filter(packHas).map(packType),
];

/** Whether the tasks in breadth of `skill` are on for this save now. */
export function wideOn(save: Save, skill: SkillId): boolean {
  return wideKinds(skill).length > 0 && levelFor(save, skill) === wideLevel(skill) && statOf(save, skill).streak >= WIDE_FROM;
}
/**
 * The level a skill gives its tasks in breadth on: its top - with the numbers to 100 (LEARN-44) level 8. Their numbers stay
 * to 20: a step aside at the ceiling (the customer's choice of 2026-12-06 ≈19:20, «На 8-м, у потолка»; and his word of
 * 2026-11-27: quickly up, sideways at the ceiling). Level 5 is no ceiling once the ladder goes on: the same two clean
 * solves that would turn them on there step the skill up.
 */
export const wideLevel = (skill: SkillId) => LEVELS[skill][1];

/**
 * The last task of a skill given through `mixWide`: whether it was one in breadth - and then how many in a row it made
 * (`row`) - and the last kind in breadth given.
 */
interface Turn { wide: boolean; kind: TaskType | null; row: number }
const turns = new WeakMap<Save, Map<SkillId, Turn>>();

/**
 * The type of the task to give where a task of `type` of `skill` was to be given: `type` itself, or a kind in breadth
 * in its place. Only the usual example of a skill is ever replaced (a step that plays another type of the skill, and a
 * skill without tasks in breadth, get `type` back and nothing is remembered). One draw of `rng` when a task in breadth
 * is given, none otherwise.
 */
export function mixWide(save: Save, skill: SkillId, type: TaskType, rng: Rng): TaskType {
  if (!usualOf(skill).includes(type)) return type;
  let of = turns.get(save);
  if (!of) turns.set(save, of = new Map());
  const last = of.get(skill), row = last?.wide ? last.row : 0;
  if (!wideOn(save, skill) || row >= (WIDE_ROW[skill] ?? 1)) { of.set(skill, { wide: false, kind: last?.kind ?? null, row: 0 }); return type; }
  const kinds = wideKinds(skill), other = kinds.filter((k) => k !== last?.kind);
  const kind = pick(other.length ? other : kinds, rng);
  of.set(skill, { wide: true, kind, row: row + 1 });
  return kind;
}
