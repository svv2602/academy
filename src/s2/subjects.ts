/**
 * The subject of every kind of task, and which subject comes next where the subjects alternate (Season 2, step 2,
 * part I; layout §4, the customer's В6 and В7: R03, R09, R10).
 * - Every kind belongs to one subject (`SUBJECT_OF`). A task of two subjects - counting in English, the note with the
 *   nuts to add - is of its first one: English, reading.
 * - Two tasks of one subject never come in a row where another subject is to be had (as LEARN-13, the key the subject).
 * - Of the subjects left the one furthest behind its share comes (45 / 25 / 15 / 15 with the parent's steps,
 *   ./shares.ts), counted over the last RECENT_KEPT tasks (`save.recent`).
 * Where the subjects alternate: the replay of a finished chain, Pip's request once it is done (src/game/planner.ts
 * `replayStep`), and the day's set of the mysterious stars (src/game/mystery.ts). Never in the first pass of a chain.
 * Pure: no randomness - of two subjects equally far behind the first of SUBJECTS comes.
 */
import type { Save } from '../core/save';
import type { TaskType } from '../game/tasks/types';
import type { SkillStep } from '../game/tasks';
import { isOpen } from '../game/skills';
import { RECENT_KEPT, SUBJECTS, type Subject } from './types';

/** The subject of each kind of task (layout §4); the tasks in breadth are examples of numbers, mathematics. */
export const SUBJECT_OF: Readonly<Record<TaskType, Subject>> = {
  count: 'math', add: 'math', sub: 'math', compare: 'math', signs: 'math', neighbors: 'math', order: 'math', missing: 'math', house: 'math',
  sum3: 'math', gap: 'math', chain: 'math', exprs: 'math', story: 'math', riddle: 'math', measure: 'math', time: 'math',
  pattern: 'logic', pairs: 'logic', simon: 'logic', sort: 'logic', odd: 'logic', diff: 'logic', puzzle: 'logic',
  en_tap: 'en', en_count: 'en', en_give: 'en', en_letter: 'en', en_word: 'en', en_talk: 'en',
  note: 'read', tell: 'read', recipe: 'read',
};

/**
 * The kinds of the new subjects a place of replays may give beside its own (R33: a finished chain may be replayed in
 * English or as reading): none before Pip is met - the words are his, and the notes are "Pip's notes"; English only
 * while the parent has it on. Step 3 (docs/18, LEARN-25): "give me what I ask" and reading English as well - the first
 * letter or a word under a picture by its level (`en_read`, a step of its skill), once that skill is open - and "read it
 * to the guest"; never "answer the guest" (a resident speaks Ukrainian), nor the recipe or a signpost (their places).
 */
export function newSubjectKinds(save: Save): (TaskType | SkillStep)[] {
  if (!save.pip.met) return [];
  const en: (TaskType | SkillStep)[] = save.english ? ['en_tap', 'en_count', 'en_give', ...(isOpen(save, 'en_read') ? ['en_read' as const] : [])] : [];
  return [...en, 'note', 'tell'];
}

/**
 * The kinds of Season 3 a place of replays may give beside its own (LEARN-41, the plan's part A4): a funny word problem
 * where its own games are of mathematics - a story to read and count, of the subject it plays already, so the subjects
 * alternate as before. Its skill «Задачі» takes its turn with the others by the rule of the replays (src/game/planner.ts
 * `weakest`): not the skill of the task just before nor the place's own last, a weak one first. None where its games are
 * of no mathematics: the problem would bring a subject the place never gave.
 */
export function storyKinds(own: readonly Subject[]): TaskType[] {
  return own.includes('math') ? ['riddle'] : [];
}

/** Notes a solved task of `subject` among the last ones: the ring keeps RECENT_KEPT, the oldest first. */
export function noteSubject(save: Pick<Save, 'recent'>, subject: Subject): void {
  save.recent.push(subject);
  if (save.recent.length > RECENT_KEPT) save.recent.splice(0, save.recent.length - RECENT_KEPT);
}

/**
 * The subject of the next task: one of `available` (the subjects this place can give).
 * - A subject whose share is 0 (English turned off) is not given while the place has another.
 * - The subject of the last task (the end of `recent`) is not given while another is left.
 * - Of the rest: the one furthest behind its share over the ring as it will be with this task in it - its share of
 *   that many tasks less the tasks of it among the last ones; of two alike the first of SUBJECTS.
 * The rule of the row comes first: a share over a half cannot be met where another subject is to be had.
 */
export function pickSubject(recent: readonly Subject[], shares: Readonly<Record<Subject, number>>, available: readonly Subject[]): Subject {
  const here = SUBJECTS.filter((k) => available.includes(k));
  if (!here.length) throw new Error('no subject is available to pick from');
  const on = here.filter((k) => shares[k] > 0);
  const open = on.length ? on : here;
  const last = recent[recent.length - 1];
  const other = open.filter((k) => k !== last);
  const from = other.length ? other : open;
  const ring = recent.slice(-(RECENT_KEPT - 1));
  const behind = (k: Subject) => shares[k] * (ring.length + 1) - ring.filter((r) => r === k).length;
  return from.reduce((best, k) => (behind(k) > behind(best) ? k : best));
}
