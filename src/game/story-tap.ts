/**
 * "Listen and touch" by a story (Season 2, step 3; the seam №4 of the plan with part B, WORLD-28): the grandfather tells
 * a short story in English - his clip asks the task in place of "Find…" - and she finds the picture of its word among the
 * pictures of its kind (./tasks/en_tap.ts `enTapExample` with `story`). The way of a task of the game (`g.task`), its end
 * noted by the planner (the subject, the word met in the book); the skill and the stars are the caller's, as for every
 * step of Pip's request (./pip-request.ts `reward`).
 */
import type { WordId } from '../s2/types';
import type { Game } from './context';
import { enTapExample } from './tasks/en_tap';
import { showTask, type TaskResult } from './taskviews/panel';

export async function runStoryTap(g: Pick<Game, 'task' | 'hooksFor' | 'plan' | 'rng'>, o: { clip: string; word: WordId; level: number; face: string }): Promise<TaskResult> {
  const spec = enTapExample(o.level, o.word, g.rng, o.clip);
  const res = await g.task(() => showTask(spec, g.hooksFor(o.face)));
  g.plan.done(spec, res);
  return res;
}
