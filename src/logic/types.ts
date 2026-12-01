/**
 * The new logic tasks (LEARN-33): what their generators share. A task is data, as every task of the panel (ARCH-09,
 * src/game/tasks/types.ts): a pure generator turns a stage and the task's `rng` into a description - what is asked,
 * what is shown, the right answer, the rungs of its hint - and draws nothing.
 *
 * A stage, not a level: these kinds are given in breadth on the top level of a skill (LEARN-27) and move no level; how
 * hard one of them is grows by its own stage, 1 to `stages` of its model.
 *
 * Until the kinds are joined to the game the names here stand apart from `TaskType`, `HintStep` and `SpokenKey`: the
 * keys of the lines are plain strings (the lines `lq_*`, `lh1_*`, `lh2_*` are not in the tables yet).
 */
import type { Rng } from '../core/rng';
import type { Outcome } from '../game/tasks/types';

export type LogicType = 'seq' | 'rowfix' | 'figcount' | 'matrix' | 'latin' | 'sticks';

/**
 * A step of a hint, carried out by the show once the cat has said the line of its rung. `arcs`: the differences between
 * the neighbours of a number row, one by one; `markUnits`: the links of a row of figures framed; `countFigures`: every
 * figure filled in turn with its number, the small ones first; `frameLines`: the row of the empty cell framed, then its
 * column; `dimUsed`: the pictures already in the row and the column of a cell dimmed one by one; `keepSquares`: the
 * squares counted aloud, then the ones to come out framed; `showSwap`: in the sample of digits, what a digit is and
 * what it becomes; `pulseNext`: the next input of the solution lit (a task answered step by step).
 */
export type LogicStep = { do: 'arcs' } | { do: 'markUnits' } | { do: 'countFigures' } | { do: 'frameLines' } | { do: 'dimUsed' }
  | { do: 'keepSquares' } | { do: 'showSwap' } | { do: 'pulseAnswer' } | { do: 'pulseNext' };
export interface LogicRung { key: string; steps: readonly LogicStep[] }
/** The hint in three rungs (LEARN-10): the way said only, the solution shown together, the right answer lit. */
export interface LogicHint { rungs: readonly [LogicRung, LogicRung, LogicRung] }
export const ladder = (way: string, together: LogicRung, lit: readonly LogicStep[] = [{ do: 'pulseAnswer' }]): LogicHint =>
  ({ rungs: [{ key: way, steps: [] }, together, { key: 'h3_show', steps: lit }] });

/**
 * `wayFirst`: the way (the line of rung 1) is said right after the question, before any mistake - the stage where she
 * meets something for the first time. The mistakes then go on from rung 2. Unlike a helper taken (the owl), it is the
 * task's own doing: a solve with no mistake is a clean one all the same.
 */
export interface LogicSpec<T extends LogicType, B> { type: T; stage: number; prompt: string; hint: LogicHint; wayFirst?: true; body: B }
export interface LogicModel<S, St, In> {
  /** How many stages the kind has. */
  stages: number;
  /** The task of `stage` (brought within 1..stages); every random choice comes from `rng`. */
  generate(stage: number, rng: Rng): S;
  start(s: S): St;
  answer(s: S, st: St, input: In): Outcome;
  /** The inputs that solve the task from state `st`, in order; none of them is a mistake. */
  solution(s: S, st: St): In[];
}

/** A stage brought within 1..`stages`. */
export const within = (stages: number, stage: number) => Math.min(stages, Math.max(1, Math.round(stage) || 1));

/** How many times a generator draws a task before it takes the plain one that always passes its check (LEARN-12). */
export const TRIES = 50;
/** The first task `make` gives that is not null; after TRIES draws, `plain()`. */
export function drawn<T>(make: () => T | null, plain: () => T): T {
  for (let i = 0; i < TRIES; i++) { const t = make(); if (t !== null) return t; }
  return plain();
}
