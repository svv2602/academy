/**
 * The trainer «Чарівна дошка» on the hub's glade (the customer's word of 2026-11-26: «отчёт и тренажёр — делаем»):
 * she picks a skill, plays TRAIN_TASKS tasks of it in a row at its level (adaptive, or the one the parent fixed), every
 * answer recorded in that skill (src/game/skills.ts `recordTask`, so the parents' report sees it). A session played to
 * its end pays a star, the first one of a day that goes on from yesterday two (`trainReward`); at most TRAIN_PAID paid
 * sessions a day - after them a session is played for the cat's praise alone, so the board is no farm of stars. On the
 * top level of a skill the board gives its kinds in breadth too, as a character does (./wide.ts `mixWide`). Closing
 * a task ends the session: what she solved is recorded, nothing is paid, nothing taken (LEARN-14). A paid session pays
 * a find of her choice and a stroke of the chalk picture too (LEARN-32, ./board-finds.ts).
 *
 * The days in a row (`save.train`, ./trainer.ts `trainDays`): a day missed starts them again quietly - nowhere does the
 * game say a run was lost; the board shows "N days in a row" from two on.
 */
import type { Save } from '../core/save';
import { BY_LEVEL } from './tasks';
import type { TaskType } from './tasks/types';
import { levelFor, recordTask, shownSkills, type SkillId } from './skills';
import { answerOf } from './taskviews/panel';
import { mixWide } from './wide';
import type { Game } from './context';
import type { Rng } from '../core/rng';
import { dayKey } from './playtime';
import type { CollectKind } from './collections';
import { drawStroke, giveFind } from './board-finds';

/** Tasks in one session (LEARN-32, the customer's word of 2026-11-30: shorter, 4 instead of 6 - about 1-2 minutes). */
export const TRAIN_TASKS = 4;
/** Sessions a day that pay their stars, finds and strokes (LEARN-32: 4 sessions of 4, about the 18 tasks of before). */
export const TRAIN_PAID = 4;

/**
 * The task types of each skill the board can give: a skill whose type follows its level (compare, series, compose) is
 * played by that rule (src/game/tasks BY_LEVEL); a skill with two types of its own alternates them. A skill not here
 * (the second season's, until its tasks are on the panel) is not offered: its line here is all the board needs.
 * «Задачі» (LEARN-41, the plan's part A4): the funny word problems, a story of its level each.
 */
const TYPES: Partial<Record<SkillId, readonly TaskType[] | keyof typeof BY_LEVEL>> = {
  count: ['count'], add: ['add'], sub: ['sub'], compare: 'compare', series: 'series', pattern: ['pattern'],
  memory: ['pairs', 'simon'], classify: ['odd', 'sort'], compose: 'compose', attention: ['diff'], assemble: ['puzzle'],
  problems: ['riddle'],
};

/** The skills the board offers: the ones the parents' section shows (a late skill once its first task is played) that it has tasks of. */
export const trainSkills = (s: Save): SkillId[] => shownSkills(s).filter((k) => TYPES[k] !== undefined);

/** The type of the `i`-th task of a session of `skill` on `level`. */
export function trainType(skill: SkillId, level: number, i: number, rng: Rng): TaskType {
  const t = TYPES[skill];
  if (!t) throw new Error(`the board has no tasks of the skill "${skill}"`);
  if (typeof t === 'string') return BY_LEVEL[t](level);
  return t.length === 1 ? t[0] : t[(i + Math.floor(rng() * 2)) % t.length];
}

/** The local day before `day` (YYYY-MM-DD). */
const yesterday = (day: string) => { const [y, m, d] = day.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };

/** The days in a row she trained, as of `today`: 0 once a day was missed. */
export function trainDays(s: Pick<Save, 'train'>, today = dayKey(new Date())): number {
  const t = s.train;
  return t && (t.last === today || t.last === yesterday(today)) ? t.days : 0;
}

/**
 * The stars a session of `skill` pays now (the customer's table of 2026-12-16: «цены на доске подходят, делай»): the price
 * of the skill by its difficulty (`SKILL_PAY`) for the first session of the day and for the one the cat advises today (once
 * a day, the cat's word adds `BOARD_PAY.advice` to the price); later ones the usual 1. The number stands on the skill's
 * button. It does not depend on the answers: trying is what counts.
 */
export const BOARD_PAY = { advice: 5, usual: 1, other: 15 } as const;
/** The price of a session of each skill by how hard the skill is (counting 10; comparing, rows, patterns, memory, sorting 15; adding, taking away, composing 25). */
export const SKILL_PAY: Readonly<Partial<Record<SkillId, number>>> = {
  count: 10,
  compare: 15, series: 15, pattern: 15, memory: 15, classify: 15,
  add: 25, sub: 25, compose: 25, problems: 25,
};
/** The price of `skill` (a skill not in the table: the middle one). */
export const skillPrice = (skill: string): number => SKILL_PAY[skill as SkillId] ?? BOARD_PAY.other;
/** Whether `skill` is the cat's advice of `today` and the homework is not yet done. */
export function isAdvice(s: Pick<Save, 'homework'>, skill: string, today = dayKey(new Date())): boolean {
  const a = s.homework?.advice;
  return !!a && a.day === today && a.skill === skill && s.homework?.done !== today;
}
export function sessionPay(s: Pick<Save, 'train' | 'homework'>, skill: string, today = dayKey(new Date())): number {
  if (isAdvice(s, skill, today)) return skillPrice(skill) + BOARD_PAY.advice;
  if (!s.train || s.train.last !== today) return skillPrice(skill);
  return BOARD_PAY.usual;
}

/**
 * A session played to its end on `today`: moves the days in a row and the paid sessions of the day, and says what it
 * pays - 2 for the first session of a day that goes on from yesterday (`again`: the cat's word of it), 1 for any other
 * paid one, 0 past TRAIN_PAID.
 */
export function trainReward(s: Pick<Save, 'train'>, today = dayKey(new Date())): { pay: 0 | 1 | 2; again: boolean; days: number } {
  const t = s.train;
  if (t && t.last === today) {
    if (t.paid >= TRAIN_PAID) return { pay: 0, again: false, days: t.days };
    t.paid++;
    return { pay: 1, again: false, days: t.days };
  }
  const on = !!t && t.last === yesterday(today);
  // a new day: the strokes of the pictures (src/game/board-finds.ts) go on
  s.train = { days: on ? t!.days + 1 : 1, last: today, paid: 1, ...(t?.drawn !== undefined ? { drawn: t.drawn } : {}) };
  return { pay: on ? 2 : 1, again: on, days: s.train.days };
}

/** What of the game a session uses; read live through it. */
export type TrainHost = Pick<Game, 'save' | 'task' | 'plan' | 'hooksFor' | 'rng' | 'addStars' | 'above' | 'hero' | 'praise' | 'persist'>;

/** Whether a session started now would pay (stars, a find, a stroke): fewer than TRAIN_PAID paid today. */
export const trainPays = (s: Pick<Save, 'train'>, today = dayKey(new Date())): boolean => !s.train || s.train.last !== today || s.train.paid < TRAIN_PAID;

/**
 * What the board's scene does round a session (src/worlds/hub/index.ts): every hook may be left out.
 * `progress` - the tasks done of TRAIN_TASKS, before each task and at the end (the dots over the task); `said` - the cat's
 * word at the end of a session that pays no find: of a day going on from yesterday or of any other; `pick` - a paid
 * session: the kinds of `offer` to take one of (resolves the kind taken); `drawn` - the stroke drawn, `whole` - the
 * picture whole (the star dust paid).
 */
export interface TrainSay {
  offer?: readonly CollectKind[];
  progress?(done: number, of: number): void;
  said?(again: boolean): Promise<unknown> | void;
  pick?(kinds: readonly CollectKind[]): Promise<CollectKind>;
  drawn?(whole: boolean): Promise<unknown> | void;
}

/**
 * A session of `skill`: TRAIN_TASKS tasks, each at the skill's level as it is then, each answer recorded. Played to its
 * end - the stars of `trainReward`, and when it pays, a find of `offer` taken and a stroke of the picture
 * (src/game/board-finds.ts), then the cat's praise; a task closed - the session ends there, nothing paid, nothing drawn.
 */
export async function runTraining(g: TrainHost, skill: SkillId, h: TrainSay = {}): Promise<'done' | 'closed'> {
  for (let i = 0; i < TRAIN_TASKS; i++) {
    h.progress?.(i, TRAIN_TASKS);
    const level = levelFor(g.save, skill), usual = trainType(skill, level, i, g.rng);
    // on the top level of a skill with a run of clean solves, a kind in breadth in the place of its usual task, by the
    // rule of every place that gives tasks (LEARN-27, LEARN-33: the customer's «2 — да» of 2026-12-01; ./wide.ts). The
    // kind is chosen as the task opens: a task turned away takes no turn.
    const res = await g.task(() => g.plan.runTask(mixWide(g.save, skill, usual, g.rng), level, g.hooksFor('🐱'), g.rng));
    if (!res.solved) return 'closed';
    recordTask(g.save, skill, res.wrong, res.helped === true, answerOf(res));
    g.persist();
  }
  h.progress?.(TRAIN_TASKS, TRAIN_TASKS);
  const today = dayKey(new Date()), worth = sessionPay(g.save, skill, today);
  const r = trainReward(g.save);
  // the reward does not depend on mistakes (src/game/no-penalties.test.ts reads the call); the table is SKILL_PAY and BOARD_PAY
  if (isAdvice(g.save, skill, today) || r.pay > 0) g.addStars(worth, g.above(g.hero.root.position, 1.4));
  else g.persist();
  const offer = h.offer ?? [];
  if (r.pay > 0 && offer.length > 0 && h.pick) {
    if (r.again) await h.said?.(true);
    giveFind(g.save, await h.pick(offer));
    g.persist();
  } else await h.said?.(r.again);
  if (r.pay > 0) {
    const { whole } = drawStroke(g.save);
    g.persist();
    await h.drawn?.(whole);
  }
  await g.praise();
  return 'done';
}
