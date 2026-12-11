/**
 * The school of a world (the customer's word of 2026-12-11: «Может школы в мирах делать?» … «школу пробуем на море»):
 * a teacher of the world gives a lesson of LESSON_TASKS tasks of one subject - in the sea Pantsyr the measures
 * (./tasks/measure.ts): metres, litres, kilograms, then once more the one of them she found hardest in this lesson. Every
 * answer is recorded in the skill «Міри» as a task of the board is (./skills.ts `recordTask`), so the parents' report
 * sees it.
 *
 * The first lesson played to its end on a day pays: the world's seal of that day in the report card (the book's page,
 * src/ui/book-school.ts), a star, and a card of the world's nature not had yet (the customer's «Как предложено» of
 * 2026-12-11); every other lesson of the day is played for the teacher's praise alone - the school is no farm of stars,
 * as the board is not (./trainer.ts TRAIN_PAID). A lesson closed in the middle ends there: what she solved is recorded,
 * nothing is paid, nothing taken (LEARN-14). A day missed takes nothing either.
 *
 * Kept in `save.school[<world>]` (src/core/save.ts): an optional field, no new version.
 */
import type { Save, SchoolMark } from '../core/save';
import { levelFor, recordTask } from './skills';
import { answerOf, showTask } from './taskviews/panel';
import { MEASURE_MODES, measureOf, type SeaMode as MeasureMode } from './tasks/measure';
import type { Game } from './context';
import type { Rng } from '../core/rng';
import { dayKey } from './playtime';

/** Tasks in a lesson: one of each measure and the hardest of them once more. */
export const LESSON_TASKS = 4;
/** The days of a seal kept per world: the report card shows the last week, the count of lessons is apart. */
export const SEAL_DAYS_KEPT = 30;
/** The seals the report card shows: the last of the days with a lesson. */
export const SEALS_SHOWN = 7;

/**
 * The cards of a world's nature (the customer's «Как предложено» of 2026-12-11; the lead chose the six of the coast):
 * each a picture of the bank of pictures (`art/<picture>.webp`, src/core/art.ts) and two lines of src/ui/strings.ts - its
 * name and one fact checked in two sources (the notes of the reserve, 2026-12-11).
 */
export interface NatureCard { id: string; picture: string; emoji: string }
export const SCHOOL_CARDS: Readonly<Record<string, readonly NatureCard[]>> = {
  sea: [
    { id: 'dolphin', picture: 'school-sea-dolphin', emoji: '🐬' },
    { id: 'seahorse', picture: 'school-sea-seahorse', emoji: '🐴' },
    { id: 'pelican', picture: 'school-sea-pelican', emoji: '🦢' },
    { id: 'cormorant', picture: 'school-sea-cormorant', emoji: '🐦‍⬛' },
    { id: 'crab', picture: 'school-sea-crab', emoji: '🦀' },
    { id: 'gull', picture: 'school-sea-gull', emoji: '🕊️' },
  ],
};
/** The worlds that have a school, in the order of the report card; the others stand there as grey outlines. */
export const SCHOOL_WORLDS: readonly string[] = Object.keys(SCHOOL_CARDS);

/** The mark of the school of `world`, as stored or none yet. */
export const schoolOf = (s: Pick<Save, 'school'>, world: string): SchoolMark => s.school?.[world] ?? { days: [], lessons: 0, cards: [] };

/** Whether a lesson of `world` played to its end now would pay: no seal of today yet. */
export const lessonPays = (s: Pick<Save, 'school'>, world: string, today = dayKey(new Date())): boolean => !schoolOf(s, world).days.includes(today);

/**
 * A lesson of `world` played to its end: counted, and when it is the first of `today`, the day's seal set and the next
 * card of the world not had yet given. Returns what it paid: `seal` - the first of the day; `card` - the id of the card
 * given (null when the day was sealed already, or every card of the world is had).
 */
export function noteLesson(s: Pick<Save, 'school'>, world: string, today = dayKey(new Date())): { seal: boolean; card: string | null } {
  const m = schoolOf(s, world);
  const seal = !m.days.includes(today);
  const next = seal ? (SCHOOL_CARDS[world] ?? []).find((c) => !m.cards.includes(c.id)) ?? null : null;
  const days = seal ? [...m.days, today].sort().slice(-SEAL_DAYS_KEPT) : m.days;
  s.school = { ...s.school, [world]: { days, lessons: m.lessons + 1, cards: next ? [...m.cards, next.id] : m.cards } };
  return { seal, card: next?.id ?? null };
}

/**
 * The mode of each task of a lesson: the three in their order, then the one with the most mistakes in it so far (of two
 * alike the earlier; with none at all, one chosen by `rng`).
 */
export function lessonMode(i: number, wrong: Readonly<Record<MeasureMode, number>>, rng: Rng): MeasureMode {
  if (i < MEASURE_MODES.length) return MEASURE_MODES[i];
  const most = Math.max(...MEASURE_MODES.map((m) => wrong[m]));
  if (most === 0) return MEASURE_MODES[Math.floor(rng() * MEASURE_MODES.length)];
  return MEASURE_MODES.find((m) => wrong[m] === most)!;
}

/** What of the game a lesson uses; read live through it. */
export type LessonHost = Pick<Game, 'save' | 'task' | 'plan' | 'hooksFor' | 'rng' | 'addStars' | 'above' | 'hero' | 'praise' | 'persist'>;

/** What the school's scene does round a lesson (src/worlds/sea/school-play.ts); every hook may be left out. */
export interface LessonSay {
  /** The tasks done of LESSON_TASKS, before each task and at the end. */
  progress?(done: number, of: number): void;
  /** A paying lesson's end: the seal set, the card given (null: every card had). */
  paid?(card: string | null): Promise<unknown> | void;
  /** A lesson of a day sealed already: the teacher's word of learning more. */
  again?(): Promise<unknown> | void;
}

/**
 * A lesson of `world` by its `teacher` (the emoji of the task panel's face): LESSON_TASKS tasks of the measures at the
 * level of «Міри» as it is then, each recorded. Played to its end - noted (`noteLesson`), the first of the day pays its
 * star; a task closed - the lesson ends there, nothing paid, nothing noted.
 */
export async function runLesson(g: LessonHost, world: string, teacher: string, h: LessonSay = {}): Promise<'done' | 'closed'> {
  const wrong: Record<MeasureMode, number> = { len: 0, vol: 0, mass: 0 };
  for (let i = 0; i < LESSON_TASKS; i++) {
    h.progress?.(i, LESSON_TASKS);
    const mode = lessonMode(i, wrong, g.rng), spec = measureOf(mode, levelFor(g.save, 'measure'), g.rng);
    const res = await g.task(() => showTask(spec, g.hooksFor(teacher)));
    if (!res.solved) return 'closed';
    g.plan.done(spec, res);
    wrong[mode] += res.wrong;
    recordTask(g.save, 'measure', res.wrong, res.helped === true, answerOf(res));
    g.persist();
  }
  h.progress?.(LESSON_TASKS, LESSON_TASKS);
  const { seal, card } = noteLesson(g.save, world);
  // the reward does not depend on mistakes (src/game/no-penalties.test.ts reads the literals)
  if (seal) {
    g.addStars(1, g.above(g.hero.root.position, 1.4));
    await h.paid?.(card);
  } else {
    g.persist();
    await h.again?.();
  }
  await g.praise();
  return 'done';
}
