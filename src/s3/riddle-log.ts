/**
 * The funny word problems in the parents' report (LEARN-41; the customer's word of 2026-12-06: «строка об историях в
 * отчёте родителей — делать»): which stories came, at which try she solved each, which she closed. The stories are
 * struck out later by her reaction, not by reading (her word of the same day: «пусть будут все - надо смотреть на живую
 * реакцию в игре»). Written at the end of every panel task (src/game/taskviews/panel.ts `TaskHooks.ended`), solved or
 * closed; a story closed is noted here only - no level, star or choice of the tasks moves by it (R44).
 */
import { isJob } from '../game/tasks/jobs';
import { RIDDLE_LOG_KEPT, type RiddleNote, type Save } from '../core/save';
import { dayKey } from '../game/playtime';
import type { TaskSpec } from '../game/tasks';
import { TALES } from './riddle-tales';

/** How a story played ended, for one line of the report. */
export type RiddleMark = 'first' | 'closed' | { try: number };
export interface RiddleRow { id: string; title: string; mark: RiddleMark }

/** Notes a funny word problem played: solved after `wrong` wrong answers in `ms`, or closed with its cross. */
export function noteRiddle(s: Pick<Save, 'riddleLog'>, id: string, res: { solved: boolean; wrong: number }, ms?: number, day = dayKey(new Date())) {
  const log = (s.riddleLog ??= []);
  const n: RiddleNote = { id, d: day, w: res.wrong };
  if (!res.solved) n.x = 1;
  else if (ms !== undefined && Number.isFinite(ms) && ms >= 0) n.ms = Math.round(ms);
  log.push(n);
  if (log.length > RIDDLE_LOG_KEPT) log.splice(0, log.length - RIDDLE_LOG_KEPT);
}

/** A story solved once more (PLAY-63): it lies on the page «Розв'язані задачки» of the book, counted. */
export function noteSolved(s: Pick<Save, 'riddlesSolved'>, id: string) {
  const all = (s.riddlesSolved ??= {});
  all[id] = (all[id] ?? 0) + 1;
}

/** The end of a panel task: a funny word problem is noted (and, solved, laid in the book), any other task left as it is. */
export function riddleEnded(s: Pick<Save, 'riddleLog' | 'riddlesSolved'>, spec: TaskSpec, res: { solved: boolean; wrong: number }, ms?: number) {
  // an order of the building (LEARN-45) is no story: it goes to «Задачі», not to the stories of the report and the book
  if (spec.type !== 'riddle' || isJob(spec.body.id)) return;
  noteRiddle(s, spec.body.id, res, ms);
  if (res.solved) noteSolved(s, spec.body.id);
}

/** The words a title of a story is made of: its first words, up to the first number to draw. */
export const TITLE_WORDS = 4;

/**
 * A story named by its first words in `lang` (up to TITLE_WORDS, never a number to draw, its last mark taken off) and
 * «…» - no line of its own to translate: the text is the story's. A story no longer in the list (struck out): null.
 */
export function riddleTitle(id: string, lang: 'uk' | 'ru'): string | null {
  const tale = TALES.find((t) => t.id === id);
  if (!tale) return null;
  const words: string[] = [];
  for (const w of tale[lang].split(/\s+/)) {
    if (words.length === TITLE_WORDS || w.includes('{')) break;
    words.push(w);
  }
  return `${words.join(' ').replace(/[.,:;!?»«"“”]+$/, '')}…`;
}

/** The last `n` stories of the log, the newest first, each with its title and how it ended; a story struck out is left out. */
export function riddleRows(s: Pick<Save, 'riddleLog'>, lang: 'uk' | 'ru', n = 5): RiddleRow[] {
  const rows: RiddleRow[] = [];
  for (const e of [...(s.riddleLog ?? [])].reverse()) {
    const title = riddleTitle(e.id, lang);
    if (title === null) continue;
    rows.push({ id: e.id, title, mark: e.x === 1 ? 'closed' : e.w === 0 ? 'first' : { try: e.w + 1 } });
    if (rows.length === n) break;
  }
  return rows;
}
