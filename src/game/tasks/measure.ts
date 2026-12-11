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
 */
import { pick, randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { SpokenKey } from '../../ui/strings';
import { ladder, numberChoices, type Hint, type Spec, type TaskModel } from './types';

export const MEASURE_MODES = ['len', 'vol', 'mass'] as const;
export type MeasureMode = typeof MEASURE_MODES[number];
/** What is asked: one measure, two together, the difference. */
export type MeasureOp = 'one' | 'add' | 'sub';

export interface MeasureBody {
  mode: MeasureMode;
  op: MeasureOp;
  /**
   * len - the pieces' lengths in metres (one, or two: `sub` - the longer first); vol - the litres in the barrel before,
   * then the jugs poured in (`one`, `add`) or the litres poured out (`sub`); mass - the weights on the pan, in kg.
   */
  parts: number[];
  /** The thing measured (an emoji): the seaweed, the barrel's soup, the thing on the balance. */
  thing: string;
  answer: number;
  choices: number[];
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

const PROMPT: Record<MeasureMode, Record<MeasureOp, SpokenKey>> = {
  len: { one: 't_metres', add: 't_metres', sub: 't_metres_more' },
  vol: { one: 't_litres', add: 't_litres', sub: 't_litres_left' },
  mass: { one: 't_kilos', add: 't_kilos', sub: 't_kilos' },
};

/** The op of a level: one measure on 1-2; together on 3; the difference on 4; on 5 one of the two. The balance always sums. */
function opOf(mode: MeasureMode, level: number, rng: Rng): MeasureOp {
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
function hintFor(mode: MeasureMode, op: MeasureOp, parts: readonly number[]): Hint {
  if (mode === 'mass') {
    return parts.every((w) => w === 1) ? ladder('h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] })
      : ladder('h1_add', { key: 'h_count', steps: [{ do: 'countOn', which: 'all' }] });
  }
  if (op === 'sub') return ladder('h1_sub', { key: 'h_left', steps: [{ do: 'countAloud', which: 'left' }] });
  return ladder(op === 'add' ? 'h1_add' : 'h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] });
}

/** A task of `mode` for `level`: every random choice from `rng`, in this order - the op, the numbers, the thing, the choices. */
export function measureOf(mode: MeasureMode, level: number, rng: Rng): MeasureSpec {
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
    body: { mode, op, parts, thing, answer, choices },
  };
}

/** A task of the kind given apart (the board, the planner): its mode first, then as `measureOf`. */
export function generate(level: number, rng: Rng): MeasureSpec {
  return measureOf(pick(MEASURE_MODES, rng), level, rng);
}

export const measure: TaskModel<MeasureSpec, null, number> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
