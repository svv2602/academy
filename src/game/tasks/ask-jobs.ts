/**
 * The count of what Вушко asks for (src/worlds/glade/ask-rules.ts): an order of the building (./jobs.ts) told of his ask -
 * the things it takes, how many there are, how many are still to bring. Five templates, one a level of «Задачі», the same
 * for every ask: only what he asks for, the thing counted and what it is carried in change. The rules of the orders stay:
 * numbers to 20 on every step, her caps (./number-cap.ts), the card with its three rungs. The ask names no number of its
 * own in words («просить грядки», not two of them): it would read as one more to count.
 */
import type { Rng } from '../../core/rng';
import type { AskKind } from '../glade-plot';
import { jobExample, jobFits, type Job } from './jobs';
import { NO_CAPS, type NumberCaps } from './number-cap';
import type { RiddleSpec } from './riddle';

/** An ask as the text tells it: its sentence, the thing counted (./jobs.ts WORDS; `many` - «скільки … ще треба»), what it is carried in, the number too many. */
interface Told { says: string; thing: string; many: string; emoji: string; box: string; other: string; otherEmoji: string }
const TOLD: Readonly<Record<AskKind, Told>> = {
  carrot: { says: 'Вушко хоче морквинку.', thing: 'seed', many: 'насінин', emoji: '🌰', box: 'bag', other: 'flower', otherEmoji: '🌷' },
  path: { says: 'Вушко просить доріжку.', thing: 'stone', many: 'камінців', emoji: '🪨', box: 'basket', other: 'flower', otherEmoji: '🌷' },
  beds: { says: 'Вушко просить грядки.', thing: 'board', many: 'дощок', emoji: '🪵', box: 'cart', other: 'nail', otherEmoji: '🔩' },
  flowers: { says: 'Вушко просить клумбу.', thing: 'flower', many: 'квіток', emoji: '🌷', box: 'basket', other: 'stone', otherEmoji: '🪨' },
  lamp: { says: 'Вушко просить ліхтарик.', thing: 'nail', many: 'цвяхів', emoji: '🔩', box: 'bag', other: 'board', otherEmoji: '🪵' },
  fence: { says: 'Вушко просить паркан.', thing: 'board', many: 'дощок', emoji: '🪵', box: 'cart', other: 'nail', otherEmoji: '🔩' },
  house: { says: 'Вушко просить будиночок.', thing: 'brick', many: 'цеглин', emoji: '🧱', box: 'cart', other: 'nail', otherEmoji: '🔩' },
};

/** The five templates of an ask. Pure: `./jobs.ts` draws their numbers. */
export function askJobs(kind: AskKind): readonly Job[] {
  const { says, thing, many, emoji, box, other, otherEmoji } = TOLD[kind];
  const plus = (n: number) => ({ n, sign: 1 as const, emoji }), minus = (n: number) => ({ n, sign: -1 as const, emoji });
  const id = (level: number) => `job_ask_${kind}_${level}`;
  return [
    { id: id(1), level: 1, range: { n: [4, 10], a: [2, 5] }, when: (n) => n.n - n.a >= 2,
      terms: (n) => [plus(n.n), minus(n.a)],
      uk: `${says} Треба {n:${thing}}. Кіт уже приніс {a}. Скільки ще треба?` },
    { id: id(2), level: 2, range: { a: [6, 12], b: [3, 8] }, when: (n) => n.a + n.b > 10,
      terms: (n) => [plus(n.a), plus(n.b)],
      uk: `${says} Кіт приніс {a:${thing}} уранці і {b} увечері. Скільки всього ${many} він приніс?` },
    { id: id(3), level: 3, range: { r: [2, 3], n: [2, 5] },
      terms: (n) => Array.from({ length: n.r }, () => plus(n.n)), tempting: (n) => [n.r + n.n],
      uk: `${says} У кота {r:${box}}, у кожному — по {n:${thing}}. Скільки всього ${many}?` },
    { id: id(4), level: 4, range: { n: [5, 20], a: [2, 8], b: [2, 8] }, when: (n) => n.n - n.a - n.b >= 1,
      terms: (n) => [plus(n.n), minus(n.a), minus(n.b)], tempting: (n) => [n.n - n.a, n.a + n.b],
      uk: `${says} Треба {n:${thing}}. Кіт приніс {a} уранці і {b} увечері. Скільки ${many} ще треба?` },
    { id: id(5), level: 5, range: { n: [5, 20], a: [2, 8], b: [2, 8], x: [2, 6] }, when: (n) => n.n - n.a - n.b >= 1,
      terms: (n) => [plus(n.n), minus(n.a), minus(n.b), { n: n.x, sign: 1, emoji: otherEmoji, extra: true }], tempting: (n) => [n.n - n.a - n.b + n.x, n.n - n.a],
      uk: `${says} Треба {n:${thing}}. Кіт приніс {a} уранці і {b} увечері, а ще знайшов {x:${other}}. Скільки ${many} ще треба?` },
  ];
}

/** The count of an ask on `level`, its numbers within `caps`: the level's own template, or the nearest below that can keep to them. */
export function askJobOf(kind: AskKind, level: number, rng: Rng, caps: NumberCaps = NO_CAPS): RiddleSpec {
  const all = askJobs(kind), fit = all.filter((j) => j.level <= level && jobFits(j, caps));
  return jobExample(level, fit.at(-1) ?? all[0], rng, caps);
}
