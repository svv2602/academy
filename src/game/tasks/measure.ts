/**
 * «Міри» - the measures of the school of the sea (the customer's «школу пробуем на море» of 2026-12-11; the plan of the
 * school, the lead's): metres, litres and kilograms, at the level of the first class - whole units to 10 (the balance to 20).
 * One kind in three modes, every answer a number of four:
 * - `len` (metres): a piece of seaweed beside a measuring rope of one-metre marks - how many metres; two pieces laid
 *   end to end - how many together; two pieces side by side - by how many metres the longer one is longer;
 * - `vol` (litres): jugs of one litre poured into a barrel - how many litres; the barrel held some, jugs poured in - how
 *   many now; the barrel held some, some poured out - how many are left;
 * - `mass` (kilograms): a thing on one pan of a balance, weights on the other, the beam level - how heavy is the thing:
 *   the sum of its weights (one-kilogram weights first, then of 2 and 5 kg, then of 10).
 * The levels: 1 - one measure to 5; 2 - one measure to 10; 3 - two measures together to 10; 4 - the difference to 10
 * (the balance: weights of 1, 2 and 5 kg to 15); 5 - together or the difference to 10 (the balance to 20, weights of 10 kg).
 * The lesson (src/game/school.ts) asks for a mode (`measureOf`); given apart, the kind picks its mode first.
 *
 * The reserve (docs/worlds/world-6.md «Навыки мира», the customer's «да, добавляй ступени в «Міри»» of 2026-12-11) adds
 * two modes, given there only - by its deeds (`measureOf`), never apart and never in the lesson of the sea (the lead's
 * decision of 2026-12-11): the rows «Довжина» and «Маса» of its table, on the same level of «Міри».
 * - `cm`: 1 - which is longer (or shorter), no numbers; 2 - a thing along a ruler, to 10 cm; 3 - to 20 cm; 4 - by how
 *   many centimetres one is longer, to 20; 5 - decimetres: a thing of whole decimetres, how many centimetres (to 100);
 * - `weigh`: 1 - which is heavier (or lighter) by the tilt of the balance, no numbers; 2 - one weight, to 10 kg; 3 - two
 *   or three weights, to 20 kg; 4 - two things of their kilograms, by how many one is heavier (to 20); 5 - grams: weights
 *   of 100, 200 and 500 g, round hundreds to 1000.
 */
import { pick, randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { Key } from '../../ui/strings';
import { ladder, numberChoices, type Hint, type Spec, type TaskModel } from './types';

/** The modes of the school of the sea: the lesson's, and those of the kind given apart. */
export const MEASURE_MODES = ['len', 'vol', 'mass'] as const;
/** The modes of the reserve: given by its deeds only (`measureOf`). */
export const RESERVE_MODES = ['cm', 'weigh'] as const;
export type MeasureMode = typeof MEASURE_MODES[number] | typeof RESERVE_MODES[number];
/**
 * What is asked: one measure, two together, the difference; `cmp` - which of two is longer or heavier (`more`) or
 * shorter or lighter, no numbers; `dm` - a length of whole decimetres in centimetres.
 */
export type MeasureOp = 'one' | 'add' | 'sub' | 'cmp' | 'dm';
/** The unit of the answer, written under the picture (`u_<unit>`); `none` - a thing is chosen, not a number. */
export type MeasureUnit = 'm' | 'l' | 'kg' | 'cm' | 'g' | 'none';

export interface MeasureBody {
  mode: MeasureMode;
  op: MeasureOp;
  /**
   * len - the pieces' lengths in metres (one, or two: `sub` - the longer first); vol - the litres in the barrel before,
   * then the jugs poured in (`one`, `add`) or the litres poured out (`sub`); mass - the weights on the pan, in kg.
   * cm - the lengths in centimetres (`dm`: in decimetres), `sub` and `cmp` the longer first; weigh - the weights on the
   * pan (kg, `g`: grams), `sub` and `cmp` the two things' kilograms, the heavier first.
   */
  parts: number[];
  /** The thing measured (an emoji): the seaweed, the barrel's soup, the thing on the balance. */
  thing: string;
  /** `sub` and `cmp` of the reserve: the second thing (the shorter, the lighter); drawn under the first. */
  other?: string;
  /** `cmp`: the longer or heavier one is asked for (true), or the shorter or lighter one. */
  more?: boolean;
  unit: MeasureUnit;
  /** A number of the unit; `cmp` - the thing chosen (an emoji, `thing` or `other`). */
  answer: number | string;
  choices: (number | string)[];
}
export type MeasureSpec = Spec<'measure', MeasureBody>;

/** The things on the balance: of the sea, none a resident's. */
export const MASS_THINGS = ['🍉', '🐚', '🎃', '🪨', '🐟', '🦪'] as const;
/** The weights of the balance by level: 1 kg only; 1 and 2; 1, 2 and 5; the same; 1, 2, 5 and 10. */
export const WEIGHTS = (level: number): readonly number[] => (level <= 1 ? [1] : level === 2 ? [1, 2] : level <= 4 ? [1, 2, 5] : [1, 2, 5, 10]);
/** The heaviest thing of a level on the balance, kg. */
export const MASS_MAX = (level: number) => (level <= 1 ? 5 : level <= 3 ? 10 : level === 4 ? 15 : 20);
/**
 * The largest answer of a level of metres and litres: 10 from the second on. Their cells are buttons a child counts by
 * tapping, 44 px each (the layout's rule): two rows of them fit the panel of a phone lying, so two ropes of a difference
 * or a barrel with its jugs stay within 10 (the class's numbers to 10); the balance goes on to 20 with few weights.
 */
export const TOP = (level: number) => (level <= 1 ? 5 : 10);

export type SeaMode = typeof MEASURE_MODES[number];
type SeaOp = 'one' | 'add' | 'sub';
const PROMPT: Record<SeaMode, Record<SeaOp, Key>> = {
  len: { one: 't_metres', add: 't_metres', sub: 't_metres_more' },
  vol: { one: 't_litres', add: 't_litres', sub: 't_litres_left' },
  mass: { one: 't_kilos', add: 't_kilos', sub: 't_kilos' },
};

/** The things of the reserve measured along a ruler: a feather, a stick, a sprout, a worm, a leaf, a carrot. */
export const CM_THINGS = ['🪶', '🪵', '🌱', '🪱', '🍃', '🥕'] as const;
/** The food of the reserve weighed for its animals. */
export const FEED_THINGS = ['🥕', '🍎', '🐟', '🌽', '🥬', '🎃'] as const;
/** The weights of the reserve's balance on its third level, kg; on its fifth, grams. */
export const RESERVE_KG = [1, 2, 5, 10] as const;
export const GRAMS = [100, 200, 500] as const;
/** The ruler's length of a level of `cm`, centimetres (the fifth: decimetres). */
export const RULER = (level: number) => (level <= 2 ? 10 : level <= 4 ? 20 : 10);


/** The op of a level: one measure on 1-2; together on 3; the difference on 4; on 5 one of the two. The balance always sums. */
function opOf(mode: SeaMode, level: number, rng: Rng): SeaOp {
  if (mode === 'mass') return level <= 1 ? 'one' : 'add';
  if (level <= 2) return 'one';
  if (level === 3) return 'add';
  if (level === 4) return 'sub';
  return rng() < 0.5 ? 'add' : 'sub';
}

/** The weights that make `kg`, the largest first, from those of the level: as a seller lays them. */
export function weightsFor(kg: number, level: number): number[] {
  const out: number[] = [];
  let left = kg;
  for (const w of [...WEIGHTS(level)].sort((a, b) => b - a)) while (left >= w) { out.push(w); left -= w; }
  return out;
}

/** The hint: one measure counted aloud; two together counted on; the difference - what is left over counted. */
function hintFor(mode: SeaMode, op: SeaOp, parts: readonly number[]): Hint {
  if (mode === 'mass') {
    return parts.every((w) => w === 1) ? ladder('h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] })
      : ladder('h1_add', { key: 'h_count', steps: [{ do: 'countOn', which: 'all' }] });
  }
  if (op === 'sub') return ladder('h1_sub', { key: 'h_left', steps: [{ do: 'countAloud', which: 'left' }] });
  return ladder(op === 'add' ? 'h1_add' : 'h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] });
}

/**
 * A choice of two with no numbers: nothing to say on the first mistake (no line of it is recorded), the right one
 * outlined on the second, lit on the third.
 */
const CHOOSE: Hint = { rungs: [{ key: null, steps: [] }, { key: null, steps: [{ do: 'outline' }] }, { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] }] };

/** Two different things of `list`, the first drawn first. */
function twoOf(list: readonly string[], rng: Rng): [string, string] {
  const a = pick(list, rng);
  const rest = list.filter((x) => x !== a);
  return [a, pick(rest, rng)];
}

/** Two or three weights of `of` summing to `lo`..`hi`, the heaviest first: drawn until the sum fits. */
function weightsIn(of: readonly number[], lo: number, hi: number, rng: Rng): number[] {
  for (;;) {
    const n = rng() < 0.5 ? 2 : 3, w = Array.from({ length: n }, () => pick(of, rng)).sort((a, b) => b - a);
    const sum = w.reduce((x, y) => x + y, 0);
    if (sum >= lo && sum <= hi) return w;
  }
}

/** Up to four answers around `answer` by `step` within `lo`..`hi` (and `also`, a mistake of its own), sorted. */
function stepChoices(rng: Rng, answer: number, step: number, lo: number, hi: number, also?: number) {
  const set = new Set([answer]);
  if (also !== undefined && also !== answer) set.add(also);
  for (const d of shuffle([-1, 1, -2, 2, 3, -3], rng)) { const v = answer + d * step; if (v >= lo && v <= hi && set.size < 4) set.add(v); }
  return [...set].sort((a, b) => a - b);
}

/** A task of the reserve's `cm` or `weigh`: every random choice from `rng` - the op, the numbers, the things, the choices. */
function reserveOf(mode: 'cm' | 'weigh', level: number, rng: Rng): MeasureSpec {
  const spec = (prompt: Key, hint: Hint, body: Omit<MeasureBody, 'mode'>): MeasureSpec => ({ type: 'measure', level, prompt, hint, body: { mode, ...body } });
  if (level <= 1) {
    // which is longer / heavier: two lengths of 3..9 cm (two weights of 1..9 kg) apart by 2 at least, the larger first
    const a = randInt(5, 9, rng), b = randInt(2, a - 2, rng), more = rng() < 0.5;
    const [x, y] = twoOf(mode === 'cm' ? CM_THINGS : FEED_THINGS, rng);
    const prompt: Key = mode === 'cm' ? (more ? 't_cm_longer' : 't_cm_shorter') : (more ? 't_kg_heavier' : 't_kg_lighter');
    const choices = rng() < 0.5 ? [x, y] : [y, x];
    return spec(prompt, CHOOSE, { op: 'cmp', parts: [a, b], thing: x, other: y, more, unit: 'none', answer: more ? x : y, choices });
  }
  if (mode === 'cm') {
    const thing = pick(CM_THINGS, rng);
    if (level <= 3) {
      const top = RULER(level), n = randInt(level === 2 ? 3 : 8, top, rng);
      return spec('t_cm', ladder('h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] }),
        { op: 'one', parts: [n], thing, unit: 'cm', answer: n, choices: numberChoices(rng, n, top) });
    }
    if (level === 4) {
      const a = randInt(6, 20, rng), b = randInt(2, a - 2, rng), other = pick(CM_THINGS.filter((x) => x !== thing), rng);
      return spec('t_cm_more', ladder('h1_sub', { key: 'h_left', steps: [{ do: 'countAloud', which: 'left' }] }),
        { op: 'sub', parts: [a, b], thing, other, unit: 'cm', answer: a - b, choices: numberChoices(rng, a - b, 20) });
    }
    // decimetres: the ruler of ten decimetres, a thing of 2..9 of them; the number of decimetres itself is the mistake offered
    const n = randInt(2, 9, rng);
    return spec('t_cm_dm', ladder('h1_tens', { key: 'h2_tens', steps: [{ do: 'countTens', which: 'all' }] }),
      { op: 'dm', parts: [n], thing, unit: 'cm', answer: n * 10, choices: stepChoices(rng, n * 10, 10, 10, 100, n) });
  }
  const thing = pick(FEED_THINGS, rng);
  if (level === 2) {
    const kg = randInt(2, 10, rng);
    return spec('t_kilos', ladder('h1_count', { key: 'h_count', steps: [{ do: 'countOn', which: 'all' }] }),
      { op: 'one', parts: [kg], thing, unit: 'kg', answer: kg, choices: numberChoices(rng, kg, 10) });
  }
  if (level === 3) {
    const w = weightsIn(RESERVE_KG, 3, 20, rng), kg = w.reduce((x, y) => x + y, 0);
    return spec('t_kilos', ladder('h1_add', { key: 'h_count', steps: [{ do: 'countOn', which: 'all' }] }),
      { op: 'add', parts: w, thing, unit: 'kg', answer: kg, choices: numberChoices(rng, kg, 20) });
  }
  if (level === 4) {
    // two things labelled with their kilograms, the balance tilted; the hint lays the weights that level it
    const a = randInt(6, 20, rng), b = randInt(2, a - 2, rng), other = pick(FEED_THINGS.filter((x) => x !== thing), rng);
    return spec('t_kg_more', ladder('h1_missing', { key: 'h_count', steps: [{ do: 'countOn', which: 'left' }] }),
      { op: 'sub', parts: [a, b], thing, other, unit: 'kg', answer: a - b, choices: numberChoices(rng, a - b, 20) });
  }
  const w = weightsIn(GRAMS, 300, 1000, rng), g = w.reduce((x, y) => x + y, 0);
  return spec('t_grams', ladder('h1_add', { key: 'h_count', steps: [{ do: 'countOn', which: 'all' }] }),
    { op: 'add', parts: w, thing, unit: 'g', answer: g, choices: stepChoices(rng, g, 100, 100, 1500) });
}

/** A task of `mode` for `level`: every random choice from `rng`, in this order - the op, the numbers, the thing, the choices. */
export function measureOf(mode: MeasureMode, level: number, rng: Rng): MeasureSpec {
  if (mode === 'cm' || mode === 'weigh') return reserveOf(mode, level, rng);
  const op = opOf(mode, level, rng), top = TOP(level);
  let parts: number[], answer: number;
  if (mode === 'mass') {
    const kg = randInt(level <= 1 ? 1 : 3, MASS_MAX(level), rng);
    parts = weightsFor(kg, level); answer = kg;
  } else if (op === 'one') {
    answer = randInt(level <= 1 ? 2 : 4, top, rng); parts = [answer];
  } else if (op === 'add') {
    answer = randInt(3, top, rng);
    const a = randInt(1, answer - 1, rng); parts = [a, answer - a];
  } else {
    const a = randInt(3, top, rng), b = randInt(1, a - 1, rng);
    parts = [a, b]; answer = a - b;
  }
  const thing = mode === 'mass' ? pick(MASS_THINGS, rng) : mode === 'len' ? '🌿' : '🫙';
  const choices = numberChoices(rng, answer, Math.max(top, MASS_MAX(level)));
  return {
    type: 'measure', level, prompt: PROMPT[mode][op], hint: hintFor(mode, op, parts),
    body: { mode, op, parts, thing, unit: mode === 'len' ? 'm' : mode === 'vol' ? 'l' : 'kg', answer, choices },
  };
}

/** A task of the kind given apart (the board, the planner): its mode first, then as `measureOf`. */
export function generate(level: number, rng: Rng): MeasureSpec {
  return measureOf(pick(MEASURE_MODES, rng), level, rng);
}

export const measure: TaskModel<MeasureSpec, null, number | string> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
