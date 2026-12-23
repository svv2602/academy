/**
 * "The feed on the scales" played in the world (WORLD-32, docs/13-worlds.md; docs/worlds/world-6.md «Задания, разыгранные
 * в мире» item 2; the mechanics from WORLD-22, ./scales.ts): on the left pan stands a bowl of feed with its mass written
 * on it, by the scales lie weights with theirs; the heroine puts weights on the right pan until the scales balance. A
 * weight put stays where she put it - a tap on it takes it off again; a weight after which the scales can no longer
 * balance by adding more is a mistake: the beam tips, the scales gently rock, nothing is taken away (the course of a
 * mistake is the frame's, ./core.ts); the hint is the one in three rungs of every task (LEARN-10).
 *
 * The rungs keep to the row «Маса» of «Міри» (the customer's «да, добавляй ступени в «Міри»» of 2026-12-11; the
 * centimetres and grams of the reserve only, the lead's decision of the same day): 1 - two weights of three
 * together make a bowl to 5 kg; 2 - two of four, to 10 kg; 3 - two or three weights of 1, 2, 5, 10 kg
 * together, to 20 kg;
 * 4 - by how much heavier: a weight already stands on the right pan, the one that is missing goes with it, to 20 kg;
 * 5 - grams: a bowl of 300-900 g by hundreds, the set of weights 100, 200, 200, 500 g and one kilogram. Written to
 * `measure` as a panel task of the skill is (the world hands the conversation its result).
 *
 * What this module keeps: the description by the level, the one rule "the scales balance", what may still balance, the
 * angle of the beam, and the course of the task over a view. How the scales look is the world's (`WeighView`,
 * src/worlds/reserve/scales.ts).
 */
import type * as THREE from 'three';
import { randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { SpokenKey } from '../../ui/strings';
import type { WorldScope } from '../scope';
import { ladder, type Hint } from '../tasks/types';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { beamAngle } from './scales';
import { taskCore, type WorldTaskShow } from './core';

export type WeighUnit = 'kg' | 'g';

export interface WeighBody {
  unit: WeighUnit;
  /** The mass of the bowl of feed on the left pan, in `unit`. */
  bowl: number;
  /** The weights standing on the right pan from the start (level 4): they are not taken off. */
  fixed: number[];
  /** The weights by the scales, in the order they lie, in `unit`. */
  weights: number[];
  /** One way that balances: the indices in `weights` (the walkthrough's and the hint's). */
  answer: number[];
}
export interface WeighSpec { type: 'weigh'; level: number; prompt: SpokenKey; hint: Hint; body: WeighBody }

/** The level of «Маса» the scales play: 1-5. */
export const weighLevel = (level: number) => Math.min(5, Math.max(1, Math.round(level)));

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
/** The right side with the weights `on` (their indices) put: the fixed ones and those. */
export const rightSide = (body: WeighBody, on: readonly number[]) => sum(body.fixed) + sum(on.map((i) => body.weights[i]));
/** The one rule of the scales: they balance. */
export const balanced = (body: WeighBody, on: readonly number[]) => rightSide(body, on) === body.bowl;

/**
 * A way to balance that keeps the weights `on` and adds some of the others (their indices, `on` first), or null - with
 * those on, the scales cannot balance any more, only by taking one off.
 */
export function wayFrom(body: WeighBody, on: readonly number[]): number[] | null {
  const off = body.weights.map((_, i) => i).filter((i) => !on.includes(i));
  const need = body.bowl - rightSide(body, on);
  if (need < 0) return null;
  for (let mask = 0; mask < 1 << off.length; mask++) {
    const add = off.filter((_, k) => mask & (1 << k));
    if (sum(add.map((i) => body.weights[i])) === need) return [...on, ...add];
  }
  return null;
}

/**
 * rad: the beam's angle for the two sides (positive - the bowl's pan goes down). Grams are counted by hundreds, so a
 * hundred grams tips it as a kilogram does.
 */
export function weighAngle(body: WeighBody, on: readonly number[]): number {
  const k = body.unit === 'g' ? 100 : 1;
  return beamAngle(body.bowl / k, rightSide(body, on) / k);
}

/** At least one weight that cannot be part of any way: a mistake can be made (the walkthrough makes one, the card asks for it). */
const hasWrong = (b: WeighBody) => b.weights.some((_, i) => wayFrom(b, [i]) === null);

/**
 * Two weights that make up the bowl together, and `n` others of 1..`max`: none of them equal to the bowl - one weight with
 * the bowl's own number would be a match of two signs, with nothing to count (2026-12-23).
 */
function pair(bowl: number, max: number, n: number, rng: Rng): WeighBody {
  const a = randInt(1, bowl - 1, rng), right = [a, bowl - a];
  const others = shuffle(Array.from({ length: max }, (_, i) => i + 1).filter((w) => w !== bowl && !right.includes(w)), rng).slice(0, n);
  const all = shuffle([...right.map((w) => ({ w, on: true })), ...others.map((w) => ({ w, on: false }))], rng);
  return { unit: 'kg', bowl, fixed: [], weights: all.map((x) => x.w), answer: all.flatMap((x, i) => (x.on ? [i] : [])) };
}

function draw(level: number, rng: Rng): WeighBody {
  switch (level) {
    case 1: return pair(randInt(3, 5, rng), 6, 1, rng);
    case 2: return pair(randInt(5, 10, rng), 10, 2, rng);
    case 3: {
      // two or three weights of the set 1, 2, 5, 10 kg together (the row «Маса» of «Міри», src/game/tasks/measure.ts),
      // to 20 kg, and two more of the set
      const SET = [1, 2, 5, 10], n = randInt(2, 3, rng), parts = Array.from({ length: n }, () => SET[randInt(0, SET.length - 1, rng)]);
      const bowl = sum(parts);
      if (bowl > 20 || bowl < 3) return draw(3, rng);
      const extra = [SET[randInt(0, 3, rng)], SET[randInt(0, 3, rng)]];
      const all = shuffle([...parts.map((w, k) => ({ w, a: k })), ...extra.map((w) => ({ w, a: -1 }))], rng);
      return { unit: 'kg', bowl, fixed: [], weights: all.map((x) => x.w), answer: all.flatMap((x, i) => (x.a >= 0 ? [i] : [])) };
    }
    case 4: {
      // by how much heavier: a weight stands on the right pan, the bowl is heavier by 2-9 kg; one weight makes up the rest
      const fixed = randInt(5, 12, rng), d = randInt(2, Math.min(9, 20 - fixed), rng), bowl = fixed + d;
      const weights = shuffle([...new Set([d, Math.max(1, d - randInt(1, 2, rng)), d + randInt(2, 4, rng)])], rng);
      return { unit: 'kg', bowl, fixed: [fixed], weights, answer: [weights.indexOf(d)] };
    }
    default: {
      // grams: a real set of weights, the bowl by hundreds; the kilogram is there - too heavy for any bowl of feed
      const weights = [100, 200, 200, 500, 1000], bowl = randInt(3, 9, rng) * 100;
      const body: WeighBody = { unit: 'g', bowl, fixed: [], weights, answer: [] };
      body.answer = wayFrom(body, [])!;
      return body;
    }
  }
}

/** The task at a level of «Маса»: it always balances one way at least and has a weight that cannot be part of any. */
export function generateWeigh(level: number, rng: Rng): WeighSpec {
  const lv = weighLevel(level);
  let body = draw(lv, rng);
  for (let k = 0; k < 50 && (!balanced(body, body.answer) || !hasWrong(body)); k++) body = draw(lv, rng);
  return {
    type: 'weigh', level: lv,
    // the recorded lines of the game until the world's own come (the world gives its own over them): what is missing to
    // the number; laid out as things (every mass as dots, grams by hundreds); the lit weight
    prompt: 'task_go_2',
    hint: ladder('h1_missing', { key: 'h2_missing', steps: [{ do: 'showNumbers' }] }),
    body,
  };
}

/** The weight a hint lights or a right tap moves now: the next of a way from what is on, else one on the pan that spoils every way. */
export function nextMove(body: WeighBody, on: readonly number[]): number {
  const way = wayFrom(body, on);
  if (way) return way.find((i) => !on.includes(i)) ?? -1;
  return on.find((i) => wayFrom(body, on.filter((j) => j !== i)) !== null) ?? on[on.length - 1] ?? -1;
}

/** The scales as a world draws them (src/worlds/reserve/scales.ts). Weight `i` is `body.weights[i]`. */
export interface WeighView {
  readonly center: THREE.Vector3;
  readonly facing: number;
  readonly extent: { side: number; depth: number };
  /** Where a tap on weight `i` is measured from (lying by the scales or standing on the pan), and how big it is (m). */
  weight(i: number): { pos: THREE.Vector3; r: number };
  /** Weight `i` goes onto the right pan (`on`) or back to its place by the scales; the beam goes to `angle`. */
  move(i: number, on: boolean, angle: number): void;
  /** The scales rock gently: a mistake. */
  rock(): void;
  /** The second rung of the hint: the bowl and every weight show their mass as dots (or hide them). */
  dots(on: boolean): void;
  /** The third rung: weight `i` glows (null - none). */
  glow(i: number | null): void;
  /** The task is over: `solved` - the balanced scales stay as they are, the weights not used go; else all of it. */
  clear(solved: boolean): void;
}

export interface WorldWeighOptions {
  /** The farthest a tap may land from a weight on the screen, in pixels. */
  reach: number;
  scope: WorldScope;
  /** Said at a mistake, before the course of the mistake (the resident's own «they rock»); none - only the frame's. */
  tip?: () => void;
}

export interface WorldWeigh extends WorldTaskShow { readonly spec: WeighSpec }

/** s of game time the last weight takes to land and the beam to settle before the task ends. */
export const SETTLE = 1.2;
/** The deliberate mistakes the walkthrough makes on the scales. */
export const WALK_MISTAKES = 2;

/** Opens the scales in the world: the prompt is said, taps put weights on and take them off until the scales balance. */
export function showWeighInWorld(spec: WeighSpec, view: WeighView, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldWeighOptions): WorldWeigh {
  const { body } = spec;
  const on: number[] = [];
  hooks.prompt(spec.prompt);
  let lit: number | null = null;
  const hint: ShownHint | null = hintOf(spec.hint, () => { lit = nextMove(body, on); view.glow(lit); }, {
    showNumbers: () => view.dots(true),
  });
  let solved = false;
  const core = taskCore(o.scope, hooks, hint, (ok) => view.clear(ok));

  function toggle(i: number) {
    if (!core.alive || solved || !Number.isInteger(i) || i < 0 || i >= body.weights.length) return;
    const putting = !on.includes(i);
    if (putting) on.push(i); else on.splice(on.indexOf(i), 1);
    if (lit === i) { lit = null; view.glow(null); }
    view.move(i, putting, weighAngle(body, on));
    if (balanced(body, on)) {
      solved = true;
      view.dots(false); view.glow(null); lit = null;
      hooks.good();
      core.solve(SETTLE * 1000 + 300);
      return;
    }
    // a weight after which no way is left, where there was one before it: the scales rock and the course of a mistake
    // follows (one more on a pan already wrong is no second mistake; a weight taken off, none)
    if (putting && wayFrom(body, on) === null && wayFrom(body, on.slice(0, -1)) !== null) { view.rock(); o.tip?.(); void core.mistake(); }
    else if (lit !== null) { lit = nextMove(body, on); view.glow(lit); }
  }
  const wrongOne = () => body.weights.findIndex((_, i) => !on.includes(i) && wayFrom(body, [...on, i]) === null);

  return {
    kind: 'weigh', spec, done: core.done, center: view.center, facing: view.facing, extent: view.extent,
    mistakes: WALK_MISTAKES,
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best = -1, bd = o.reach;
      body.weights.forEach((_, i) => { const d = screenDist(view.weight(i).pos); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) toggle(best);
      return true;
    },
    // the walkthrough's door: the weights not of the way come off, the way's go on, one by one
    solve: () => {
      for (const i of [...on]) if (!body.answer.includes(i)) toggle(i);
      for (const i of body.answer) if (!on.includes(i) && !solved) toggle(i);
    },
    // a wrong move: a weight that leaves no way; taken off at once, so the next wrong move has one to put again
    wrong: () => {
      if (!core.alive || solved) return false;
      const i = wrongOne();
      if (i < 0) return false;
      toggle(i);
      toggle(i);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'weigh', phase: core.phase, wrongs: core.wrongs, moves: on.length, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => {
      if (!core.alive || solved) return [];
      const next = nextMove(body, on);
      return body.weights.map((_, i) => ({ ...view.weight(i), right: i === next, lit: i === lit }));
    },
    progress: () => [],
    resume: () => {},
    update: () => {},
  };
}
