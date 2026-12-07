/**
 * The orders of the building (LEARN-45, docs/19-season-3.md; the plan of the place: an order is a task inside the
 * building - «a wall of three rows of four boards: how many to take?»): on «Моя галявина» the cat asks to build
 * something, and on the way there is a count. An order is read, not said (her class reads, numbers to 20): its text on
 * the card of a funny word problem, the cat's one recorded question «Прочитай задачку і порахуй!». No catches: it is
 * building, not «Смішні задачки» (the lead, 2026-12-06).
 *
 * An order is the panel's kind `riddle` (../taskviews/riddle.ts - the card, the four numbers, the three rungs of the
 * hint); what is its own is how its numbers are made: `terms` - the numbers of its example, in order, each with its
 * sign and the picture of one (rung 2 draws them as groups: three rows of four boards are three groups of four, the
 * example "4 + 4 + 4 = ?"), the number too many crossed out. The answer is the sum of the terms; every number of an
 * order, the answer and every sum on the way to it are 20 at most. A word by a number takes the form the number asks
 * for (`{a:board}` - 1 дошка, 2 дошки, 5 дощок). Pure: every number comes from the `rng` given.
 *
 * The texts: the customer's «тексты заказов - ок» of 2026-12-06 ≈21:34, with the lead's two changes.
 *
 * Levels follow the skill «Задачі» (`problems`): 1 - one action within 10; 2 - one action within 20; 3 - equal parts
 * (a sum of the same number); 4 - two actions; 5 - two actions and a number too many.
 */
import { randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import { RIDDLE_HINT, type RiddlePart, type RiddleSpec } from './riddle';
import { numberChoices } from './types';

/** The prefix of the id of every order: what tells an order from a story of «Смішні задачки». */
export const JOB = 'job_';
export const isJob = (id: string) => id.startsWith(JOB);
/** The largest number an order holds, given, reached on the way or asked: the numbers of the first class. */
export const JOB_MAX = 20;
/** How many draws an order gets to meet its conditions before it counts as broken. */
export const JOB_DRAWS = 200;

/** The three forms of a word by its number: 1 (21…), 2–4 (22–24…), 5 and more (and 11–14). */
export type Forms = readonly [one: string, few: string, many: string];
export interface Word { readonly uk: Forms; readonly ru: Forms }
/** The form a number asks of the word by it, in Ukrainian and Russian alike. */
export function formOf(n: number): 0 | 1 | 2 {
  const tens = n % 100, ones = n % 10;
  if (tens >= 11 && tens <= 14) return 2;
  return ones === 1 ? 0 : ones >= 2 && ones <= 4 ? 1 : 2;
}
export const WORDS: Readonly<Record<string, Word>> = {
  stone: { uk: ['камінець', 'камінці', 'камінців'], ru: ['камешек', 'камешка', 'камешков'] },
  flower: { uk: ['квітка', 'квітки', 'квіток'], ru: ['цветок', 'цветка', 'цветов'] },
  board: { uk: ['дошка', 'дошки', 'дощок'], ru: ['доска', 'доски', 'досок'] },
  row: { uk: ['ряд', 'ряди', 'рядів'], ru: ['ряд', 'ряда', 'рядов'] },
  wall: { uk: ['стіна', 'стіни', 'стін'], ru: ['стена', 'стены', 'стен'] },
  pane: { uk: ['вікно', 'вікна', 'вікон'], ru: ['окно', 'окна', 'окон'] },
  section: { uk: ['секція', 'секції', 'секцій'], ru: ['секция', 'секции', 'секций'] },
  nail: { uk: ['цвях', 'цвяхи', 'цвяхів'], ru: ['гвоздь', 'гвоздя', 'гвоздей'] },
  // the tasks of her own plot (./plot-jobs.ts)
  bed: { uk: ['грядка', 'грядки', 'грядок'], ru: ['грядка', 'грядки', 'грядок'] },
  seed: { uk: ['насінина', 'насінини', 'насінин'], ru: ['семечко', 'семечка', 'семечек'] },
  guest: { uk: ['гість', 'гості', 'гостей'], ru: ['гость', 'гостя', 'гостей'] },
  pet: { uk: ['улюбленець', 'улюбленці', 'улюбленців'], ru: ['питомец', 'питомца', 'питомцев'] },
  treat: { uk: ['смаколик', 'смаколики', 'смаколиків'], ru: ['угощение', 'угощения', 'угощений'] },
  carrot: { uk: ['морквина', 'морквини', 'морквин'], ru: ['морковка', 'морковки', 'морковок'] },
  pumpkin: { uk: ['гарбуз', 'гарбузи', 'гарбузів'], ru: ['тыква', 'тыквы', 'тыкв'] },
  sunflower: { uk: ['соняшник', 'соняшники', 'соняшників'], ru: ['подсолнух', 'подсолнуха', 'подсолнухов'] },
  strawberry: { uk: ['полуничка', 'полунички', 'полуничок'], ru: ['клубничка', 'клубнички', 'клубничек'] },
};

/** The pictures of the things counted (rung 2 of the hint). */
const STONE = '🪨', FLOWER = '🌷', BOARD = '🪵', WINDOW = '🪟', NAIL = '🔩';

/** The numbers of an order, by their letter. */
export type Numbers = Readonly<Record<string, number>>;
/** One number of the example of an order: how many, its sign, the picture of one; `extra` - the number too many. */
export interface Term { n: number; sign: 1 | -1; emoji: string; extra?: true }
export interface Job {
  id: string;
  level: number;
  /** The text: `{a}` - the number in digits, `{a:word}` - with a word of WORDS in its form. */
  uk: string; ru: string;
  /** The numbers each letter may take. */
  range: Readonly<Record<string, readonly [number, number]>>;
  /** What must hold between them. */
  when?: (n: Numbers) => boolean;
  /** The example: its numbers in order; the answer is their sum (the number too many left out). */
  terms: (n: Numbers) => Term[];
  /** Answers of the hasty one, among the choices when they are no right answer: the counts added up, every number taken. */
  tempting?: (n: Numbers) => number[];
}

const times = (k: number, t: Term): Term[] => Array.from({ length: k }, () => ({ ...t }));

export const JOBS: readonly Job[] = [
  // ---------- level 1: one action within 10 ----------
  { id: 'job_path', level: 1, range: { a: [2, 5], b: [2, 5] },
    terms: (n) => [{ n: n.a, sign: 1, emoji: STONE }, { n: n.b, sign: 1, emoji: STONE }],
    uk: 'Кіт хоче доріжку від хвіртки до будиночка. На першу половину треба {a:stone}, на другу — ще {b}. Скільки камінців треба на всю доріжку?',
    ru: 'Кот хочет дорожку от калитки до домика. На первую половину нужно {a:stone}, на вторую — ещё {b}. Сколько камешков нужно на всю дорожку?' },
  { id: 'job_flowers', level: 1, range: { n: [6, 10], a: [2, 5] },
    terms: (n) => [{ n: n.n, sign: 1, emoji: FLOWER }, { n: n.a, sign: -1, emoji: FLOWER }],
    uk: 'На клумбу треба {n:flower}. Кіт уже приніс {a}. Скільки квіток ще треба принести?',
    ru: 'На клумбу нужно {n:flower}. Кот уже принёс {a}. Сколько цветов ещё нужно принести?' },
  // ---------- level 2: one action within 20 ----------
  { id: 'job_boards_left', level: 2, range: { a: [11, 18], b: [3, 9] }, when: (n) => n.a - n.b >= 2,
    terms: (n) => [{ n: n.a, sign: 1, emoji: BOARD }, { n: n.b, sign: -1, emoji: BOARD }],
    uk: 'Кіт приніс {a:board}. На підлогу пішло {b}. Скільки дощок лишилося на паркан?',
    ru: 'Кот принёс {a:board}. На пол ушло {b}. Сколько досок осталось на забор?' },
  { id: 'job_path_long', level: 2, range: { a: [6, 12], b: [3, 8] }, when: (n) => n.a + n.b > 10,
    terms: (n) => [{ n: n.a, sign: 1, emoji: STONE }, { n: n.b, sign: 1, emoji: STONE }],
    uk: 'До грядок веде доріжка: {a:stone} уже лежать, ще {b} кіт несе в кошику. Скільки камінців буде в доріжці?',
    ru: 'К грядкам ведёт дорожка: {a:stone} уже лежат, ещё {b} кот несёт в корзинке. Сколько камешков будет в дорожке?' },
  // ---------- level 3: equal parts, a sum of the same number ----------
  { id: 'job_rows', level: 3, range: { r: [2, 3], n: [2, 5] },
    terms: (n) => times(n.r, { n: n.n, sign: 1, emoji: BOARD }), tempting: (n) => [n.r + n.n],
    uk: 'Кіт будує стіну: {r:row} по {n:board} в кожному. Скільки дощок узяти?',
    ru: 'Кот строит стену: {r:row} по {n:board} в каждом. Сколько досок взять?' },
  { id: 'job_windows', level: 3, range: { s: [2, 3], w: [2, 4] },
    terms: (n) => times(n.s, { n: n.w, sign: 1, emoji: WINDOW }), tempting: (n) => [n.s + n.w],
    uk: 'У будиночку {s:wall} з вікнами, у кожній — по {w:pane}. Скільки вікон треба поставити?',
    ru: 'В домике {s:wall} с окнами, в каждой — по {w:pane}. Сколько окон нужно поставить?' },
  // ---------- level 4: two actions ----------
  { id: 'job_fence', level: 4, range: { w: [2, 4], d: [1, 3] }, when: (n) => n.w > n.d,
    terms: (n) => [n.w, n.d, n.w, n.d].map((k) => ({ n: k, sign: 1 as const, emoji: BOARD })), tempting: (n) => [n.w + n.d],
    uk: 'Кіт обгороджує клумбу парканом. Уздовж клумби — {w:section}, упоперек — {d}. Паркан іде з усіх чотирьох боків. Скільки секцій треба?',
    ru: 'Кот огораживает клумбу забором. Вдоль клумбы — {w:section}, поперёк — {d}. Забор идёт со всех четырёх сторон. Сколько секций нужно?' },
  { id: 'job_short', level: 4, range: { n: [5, 9], h: [6, 17] }, when: (n) => n.h > n.n && n.h < 2 * n.n,
    terms: (n) => [{ n: n.n, sign: 1, emoji: BOARD }, { n: n.n, sign: 1, emoji: BOARD }, { n: n.h, sign: -1, emoji: BOARD }], tempting: (n) => [2 * n.n],
    uk: 'Кіт хоче поставити дві стіни по {n:board}. У нього є {h}. Скільки дощок не вистачає?',
    ru: 'Кот хочет поставить две стены по {n:board}. У него есть {h}. Сколько досок не хватает?' },
  { id: 'job_two', level: 4, range: { a: [4, 9], b: [3, 8], c: [2, 7] },
    terms: (n) => [{ n: n.a, sign: 1, emoji: BOARD }, { n: n.b, sign: 1, emoji: BOARD }, { n: n.c, sign: -1, emoji: BOARD }], tempting: (n) => [n.a + n.b],
    uk: 'Кіт приніс {a:board} уранці і {b} увечері. На лавочку пішло {c}. Скільки дощок лишилося?',
    ru: 'Кот принёс {a:board} утром и {b} вечером. На скамейку ушло {c}. Сколько досок осталось?' },
  // ---------- level 5: two actions and a number too many ----------
  { id: 'job_rows_extra', level: 5, range: { r: [3, 4], n: [3, 5], x: [2, 6] },
    terms: (n) => [...times(n.r, { n: n.n, sign: 1, emoji: BOARD }), { n: n.x, sign: 1, emoji: NAIL, extra: true }], tempting: (n) => [n.r * n.n + n.x],
    uk: 'Кіт будує стіну: {r:row} по {n:board}. Ще він знайшов {x:nail}. Скільки дощок треба на стіну?',
    ru: 'Кот строит стену: {r:row} по {n:board}. Ещё он нашёл {x:nail}. Сколько досок нужно на стену?' },
  { id: 'job_two_extra', level: 5, range: { a: [4, 9], b: [3, 8], c: [2, 7], x: [2, 6] },
    terms: (n) => [{ n: n.a, sign: 1, emoji: BOARD }, { n: n.b, sign: 1, emoji: BOARD }, { n: n.c, sign: -1, emoji: BOARD }, { n: n.x, sign: 1, emoji: NAIL, extra: true }],
    tempting: (n) => [n.a + n.b - n.c + n.x],
    uk: 'Кіт приніс {a:board} уранці і {b} увечері. На лавочку пішло {c}. А ще в нього є {x:nail}. Скільки дощок лишилося?',
    ru: 'Кот принёс {a:board} утром и {b} вечером. На скамейку ушло {c}. А ещё у него есть {x:nail}. Сколько досок осталось?' },
];

/** The answer of the terms: their sum with their signs, the number too many left out. */
export const answerOf = (terms: readonly Term[]): number => terms.filter((t) => !t.extra).reduce((s, t) => s + t.sign * t.n, 0);
/** The sums on the way to the answer, in order (each one 0..JOB_MAX in an order). */
const sumsOf = (terms: readonly Term[]): number[] => terms.filter((t) => !t.extra).reduce<number[]>((all, t) => [...all, (all.at(-1) ?? 0) + t.sign * t.n], []);

/** Numbers for an order: each within its range, its condition holding, the answer above 0, nothing above JOB_MAX. */
export function numbersOf(job: Job, rng: Rng): Numbers {
  for (let i = 0; i < JOB_DRAWS; i++) {
    const n: Record<string, number> = {};
    for (const [k, [lo, hi]] of Object.entries(job.range)) n[k] = randInt(lo, hi, rng);
    if (job.when && !job.when(n)) continue;
    const terms = job.terms(n), sums = sumsOf(terms);
    if (answerOf(terms) < 1 || sums.some((s) => s < 0 || s > JOB_MAX) || terms.some((t) => t.n > JOB_MAX)) continue;
    return n;
  }
  throw new Error(`the order "${job.id}" found no numbers for its conditions in ${JOB_DRAWS} draws`);
}

/** The text of an order with its numbers: `{a}` in digits, `{a:word}` in digits with the word in its form. */
export function textOf(text: string, lang: 'uk' | 'ru', n: Numbers): string {
  return text.replace(/\{(\w+)(?::(\w+))?\}/g, (_, k: string, w?: string) => {
    if (!(k in n)) throw new Error(`no number "${k}" for the text "${text}"`);
    if (!w) return String(n[k]);
    const word = WORDS[w];
    if (!word) throw new Error(`no word "${w}" for the text "${text}"`);
    return `${n[k]} ${word[lang][formOf(n[k])]}`;
  });
}

/** The example of the terms, the number too many left out: "4 + 4 + 4", "8 + 8 − 13". */
export const exampleOf = (terms: readonly Term[]): string =>
  terms.filter((t) => !t.extra).map((t, i) => `${i ? (t.sign < 0 ? ' − ' : ' + ') : ''}${t.n}`).join('');

/** The orders of `level`: those of it; a level with none takes those of the nearest level below. */
export function jobsFor(level: number): readonly Job[] {
  for (let l = level; l >= 1; l--) { const own = JOBS.filter((j) => j.level === l); if (own.length) return own; }
  return JOBS.filter((j) => j.level === 1);
}

/** The task of the order `job` on `level`: the card of a funny word problem, its numbers and its answers from `rng`. */
export function jobExample(level: number, job: Job, rng: Rng): RiddleSpec {
  const n = numbersOf(job, rng);
  return jobSpec(level, job.id, textOf(job.uk, 'uk', n), textOf(job.ru, 'ru', n), job.terms(n), job.tempting?.(n) ?? [], rng);
}

/**
 * The card of an order (and of a task of her plot, ./plot-jobs.ts): its texts with the numbers in place, its terms, the
 * hasty one's answers; the four choices from `rng` - the right one, up to two tempting ones, the rest near it.
 */
export function jobSpec(level: number, id: string, uk: string, ru: string, terms: readonly Term[], tempting: readonly number[], rng: Rng): RiddleSpec {
  const right = answerOf(terms);
  const set = new Set([right, ...tempting.filter((v) => v >= 0 && v <= JOB_MAX && v !== right)].slice(0, 3));
  for (const v of shuffle(numberChoices(rng, right, JOB_MAX, 6), rng)) if (set.size < 4) set.add(v);
  const options = [...set].sort((a, b) => a - b);
  const parts: RiddlePart[] = terms.map((t) => ({ n: t.n, emoji: t.emoji, extra: t.extra === true }));
  return {
    type: 'riddle', level, prompt: 't_riddle', hint: RIDDLE_HINT,
    body: { id, uk, ru, parts, example: exampleOf(terms), trick: false, options, answer: options.indexOf(right) },
  };
}

/** An order of `level`, drawn by `rng`. */
export function jobOf(level: number, rng: Rng): RiddleSpec {
  const all = jobsFor(level);
  return jobExample(level, all[Math.floor(rng() * all.length)], rng);
}
