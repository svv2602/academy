/**
 * «Час» - the time, a skill of the reserve (docs/worlds/world-6.md «Навыки мира», the row «Час»; the customer's
 * «да, добавляй ступени в «Міри»» of 2026-12-11 keeps it a skill of its own). One kind, `time` (not `clock`: the Sky Islands'
 * chains have a step of that name, src/worlds/sky/clock.ts), five levels:
 * 1 - the part of the day of a picture (ранок, день, вечір, ніч); 2 - whole hours on a clock face; 3 - «пів на»: half
 * past, named by the next hour as Ukrainian says it; 4 - «через 2 години»: the hour a few hours later, round the face
 * within 12; 5 - minutes by five.
 * The answers are written: words of the parts of the day, «пів на …», or the time in digits («3:00», «7:25»); the face
 * is drawn by the show (../taskviews/time.ts `clockFace`). The feeding clock of the reserve (WORLD-33, a deed in the
 * world) takes its times from `clockOf` and names them by `timeText`.
 */
import { pick, randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { Key } from '../../ui/strings';
import type { Hint, Spec, TaskModel } from './types';

/** What is asked: the part of the day, the hour, half past, the hour later, the minutes. */
export type TimeOp = 'part' | 'hour' | 'half' | 'later' | 'min';
export const PARTS = ['morning', 'day', 'evening', 'night'] as const;
export type DayPart = typeof PARTS[number];

export interface TimeBody {
  op: TimeOp;
  /** The time on the face: the hour 1..12 and the minutes (0 for whole hours, 30 for half past); none of `part`. */
  h: number;
  m: number;
  /** `later`: how many hours later. */
  n?: number;
  /** `part`: the part of the day and its picture (two emoji). */
  part?: DayPart;
  scene?: string[];
  /** The written answer: a key of the strings (a part of the day, «пів на …») or the time in digits. */
  answer: string;
  choices: string[];
}
export type TimeSpec = Spec<'time', TimeBody>;

/** The pictures of each part of the day: the sky and what is done then. */
export const SCENES: Readonly<Record<DayPart, readonly (readonly string[])[]>> = {
  morning: [['🌅', '🪥'], ['🌄', '🐓'], ['🌅', '🥣']],
  day: [['☀️', '🍲'], ['☀️', '⚽'], ['🌞', '🏖️']],
  evening: [['🌇', '🛁'], ['🌆', '📖'], ['🌇', '🐄']],
  night: [['🌙', '😴'], ['🌜', '🦉'], ['🌌', '🛏️']],
};

/** The key of a part of the day; the key of «пів на» the hour `h` (half past h - 1). */
export const partKey = (p: DayPart) => `day_${p}` as Key;
export const halfKey = (h: number) => `half_${h}` as Key;
/** The hour after `h` on the face: 12 is followed by 1. */
export const next = (h: number, by = 1) => ((h - 1 + by) % 12 + 12) % 12 + 1;
/** The time in digits: «3:00», «7:25». */
export const digits = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
/**
 * The name of a time on the face as the reserve's feeding clock says it under the face: whole hours and minutes in
 * digits, half past as «пів на …» - a key of the strings.
 */
export const timeText = (h: number, m: number): { key: Key } | { text: string } => (m === 30 ? { key: halfKey(next(h)) } : { text: digits(h, m) });

/**
 * A time of a level for the feeding clock and for the task: 2 - a whole hour; 3 - half past; 4 - a whole hour (the
 * task adds its hours); 5 - minutes by five (not 0 and not 30, which are the lower levels' own). The hour 1..12.
 */
export function clockOf(level: number, rng: Rng): { h: number; m: number } {
  const h = randInt(1, 12, rng);
  if (level <= 2 || level === 4) return { h, m: 0 };
  if (level === 3) return { h, m: 30 };
  let m = 5 * randInt(1, 11, rng);
  if (m === 30) m = 35;
  return { h, m };
}

/** No recorded line of the clocks: nothing said on the first mistake; the second shows on the face, the third lights. */
const hintOf = (steps: Hint['rungs'][1]['steps']): Hint =>
  ({ rungs: [{ key: null, steps: [] }, { key: null, steps }, { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] }] });

/** Up to four unique strings, `answer` among them, in the order of the face (sorted by `order`). */
function four(answer: string, others: readonly string[], order: (s: string) => number) {
  const set = new Set([answer]);
  for (const o of others) if (set.size < 4) set.add(o);
  return [...set].sort((a, b) => order(a) - order(b));
}
/** The minutes of a time in digits, from 1:00 of the face. */
const minutesOf = (s: string) => { const [h, m] = s.split(':').map(Number); return (h % 12) * 60 + m; };

/** A task of `level`: every random choice from `rng`, in this order - the time (or the part), the hours later, the choices. */
export function generate(level: number, rng: Rng): TimeSpec {
  const spec = (prompt: Key, hint: Hint, body: TimeBody, cond?: TimeSpec['cond']): TimeSpec =>
    ({ type: 'time', level, prompt, ...(cond ? { cond } : {}), hint, body });
  if (level <= 1) {
    const part = pick(PARTS, rng), scene = [...pick(SCENES[part], rng)];
    return spec('t_time_part', hintOf([{ do: 'outline' }]),
      { op: 'part', h: 0, m: 0, part, scene, answer: partKey(part), choices: PARTS.map(partKey) });
  }
  const { h, m } = clockOf(level, rng);
  if (level === 2) {
    const answer = digits(h, 0);
    const others = shuffle([next(h, 1), next(h, -1), next(h, 2), 12 === h ? 6 : 12], rng).map((x) => digits(x, 0));
    return spec('t_time_hour', hintOf([{ do: 'hands' }]), { op: 'hour', h, m, answer, choices: four(answer, others, minutesOf) });
  }
  if (level === 3) {
    // half past h is «пів на» the next hour; the hour the short hand has passed is the mistake offered first
    const answer = halfKey(next(h));
    const others = [halfKey(h), ...shuffle([halfKey(next(h, 2)), halfKey(next(h, -1))], rng)];
    const order = (k: string) => (Number(k.slice(5)) - next(h) + 18) % 12;
    return spec('t_time_hour', hintOf([{ do: 'hands' }]), { op: 'half', h, m, answer, choices: four(answer, others, order) });
  }
  if (level === 4) {
    const n = randInt(2, 3, rng), later = next(h, n), answer = digits(later, 0);
    const others = shuffle([next(later, 1), next(later, -1), next(h, n + 2), h], rng).map((x) => digits(x, 0));
    return spec('t_time_later', hintOf([{ do: 'tick' }]), { op: 'later', h, m, n, answer, choices: four(answer, others, minutesOf) },
      { key: 'cond_time_later', vars: { n } });
  }
  // minutes by five: the number the long hand points at read as minutes (7:04 for 7:20) is the mistake offered first
  const answer = digits(h, m);
  const others = [digits(h, m / 5), ...shuffle([digits(h, m + 5 > 55 ? m - 10 : m + 5), digits(h, m - 5 < 5 ? m + 10 : m - 5), digits(next(h), m)], rng)];
  return spec('t_time_hour', hintOf([{ do: 'fives' }]), { op: 'min', h, m, answer, choices: four(answer, others, minutesOf) });
}

export const time: TaskModel<TimeSpec, null, string> = {
  generate,
  start: () => null,
  answer: (s, _st, input) => (input === s.body.answer ? 'right' : 'wrong'),
  solution: (s) => [s.body.answer],
};
