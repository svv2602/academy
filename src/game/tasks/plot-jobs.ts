/**
 * The tasks of her own plot on «Моя галявина» (the customer's «да, делаем 2, потом 1…» of 2026-12-07 ≈13:40; the plan
 * of the lead's of the same day): the orders of the building (./jobs.ts, LEARN-45) with no numbers made up - the numbers
 * are her beds, her seeds, her crops, her guests and pets - and the right answer changes the glade (src/game/glade-plot.ts):
 * the cat plants the empty beds asked about with seeds of his own, gives the seeds asked about, treats the ones counted.
 * A change only adds; hers is never spent.
 *
 * The rules of the orders stay: numbers to 20 (every sum on the way too), the levels of «Задачі», the card of a funny
 * word problem with its three rungs of the hint. A task is offered only when her plot holds its numbers within its level
 * and its answer is 1 or more; none held - the orders of ./jobs.ts, as on a new glade. Pure: what her plot is comes in
 * (`plotNow`), every number the cat brings from the `rng` given.
 */
import type { Rng } from '../../core/rng';
import { randInt } from '../../core/util';
import type { Save } from '../../core/save';
import { GARDEN_PLANTS, PLANTS, type GardenPlant, type Plant } from '../build/plants';
import { GUESTS, type GuestId } from '../build/guests';
import { PLACE, bedsOf, seedsOf } from '../gifts';
import type { PlotChange } from '../glade-plot';
import type { RiddleSpec } from './riddle';
import { JOB_MAX, answerOf, jobSpec, textOf, type Numbers, type Term } from './jobs';

/** What her plot holds, read from the save and the pets living on the glade. */
export interface PlotNow {
  /** Bed cells of the plot, and those planted. */
  beds: number; planted: number;
  /** Seeds in her hands, of each plant. */
  seeds: Partial<Record<Plant, number>>;
  /** The crops in the store of the first version's plants (the guests' food). */
  crops: Partial<Record<GardenPlant, number>>;
  /** The guests who came. */
  guests: GuestId[];
  /** The pets of the worlds living on the glade now. */
  pets: string[];
}

/** Each guest's plant: whose crop it eats (src/worlds/glade/visitor-rules.ts GUEST_OF, held equal by the test). */
export const GUEST_PLANT: Readonly<Record<GuestId, GardenPlant>> = { rabbit: 'carrot', mouse: 'pumpkin', tit: 'sunflower', snail: 'strawberry' };

/** Her plot as the tasks read it: nothing is written (a damaged field is read as none). */
export function plotNow(s: Save, pets: readonly string[]): PlotNow {
  const ws = (s.worlds?.[PLACE] ?? {}) as unknown as Record<string, unknown>;
  const { all, planted } = bedsOf(s);
  const seeds: Partial<Record<Plant, number>> = {};
  for (const p of PLANTS) { const k = seedsOf(s)[p]; if (Number.isInteger(k) && (k as number) > 0) seeds[p] = k; }
  const store = ws.crops && typeof ws.crops === 'object' && !Array.isArray(ws.crops) ? ws.crops as Record<string, unknown> : {};
  const crops: Partial<Record<GardenPlant, number>> = {};
  for (const p of GARDEN_PLANTS) { const k = store[p]; if (Number.isInteger(k) && (k as number) > 0) crops[p] = k as number; }
  const guests = Array.isArray(ws.guests) ? [...new Set(ws.guests.filter((x): x is GuestId => (GUESTS as readonly unknown[]).includes(x)))] : [];
  return { beds: all, planted, seeds, crops, guests, pets: [...new Set(pets)] };
}

/** The change of the right answer (src/game/glade-plot.ts `reward`). */
export interface PlotDo { kind: PlotChange; n: number; plant?: Plant; who?: readonly string[] | 'all' }

/** A task drawn from her plot: its numbers, the guest it is told of (null - the cat), the plants of its words. */
interface Drawn { n: Numbers; who?: GuestId | null; words?: Readonly<Record<string, string>> }

interface PlotJob {
  id: string;
  /** The levels of «Задачі» it is offered on: on 1 every number and sum is 10 at most, else 20. */
  levels: readonly number[];
  /** `{who}` - the guest's name (or the cat's); `{a:@A}` - the word of `words.A`; else as ./jobs.ts `textOf`. */
  uk: string; ru: string;
  /** Her numbers for it, and the cat's drawn from `rng`; null - her plot does not hold it. */
  draw(p: PlotNow, rng: Rng): Drawn | null;
  terms(n: Numbers, d: Drawn): Term[];
  tempting?(n: Numbers): number[];
  change(d: Drawn, p: PlotNow): PlotDo;
}

const BED = '🟫', SPROUT = '🌱', SEED = '🌰', PET = '🐾', TREAT = '🍪';
const GUEST_EMOJI: Readonly<Record<GuestId, string>> = { rabbit: '🐰', mouse: '🐭', tit: '🐦', snail: '🐌' };
const CROP_EMOJI: Readonly<Record<GardenPlant, string>> = { carrot: '🥕', pumpkin: '🎃', sunflower: '🌻', strawberry: '🍓' };
/** The names of the guests in the texts; the cat's when a task tells of no guest. */
const NAMES: Readonly<Record<GuestId | 'cat', { uk: string; ru: string }>> = {
  rabbit: { uk: 'Кролик', ru: 'Кролик' }, mouse: { uk: 'Мишка', ru: 'Мышка' }, tit: { uk: 'Синичка', ru: 'Синичка' },
  snail: { uk: 'Равлик', ru: 'Улитка' }, cat: { uk: 'Кіт', ru: 'Кот' },
};

const pickOf = <T>(xs: readonly T[], rng: Rng): T => xs[Math.floor(rng() * xs.length)];
const seedsIn = (p: PlotNow) => Object.values(p.seeds).reduce((a, b) => a + (b ?? 0), 0);
/** The plant she holds most seeds of (the first of the list on a tie; none - a carrot). */
const mostHeld = (p: PlotNow): Plant => PLANTS.reduce<Plant>((best, x) => ((p.seeds[x] ?? 0) > (p.seeds[best] ?? 0) ? x : best), 'carrot');
const times = (k: number, t: Term): Term[] => Array.from({ length: k }, () => ({ ...t }));

export const PLOT_JOBS: readonly PlotJob[] = [
  // ---------- one action: within 10 on level 1, within 20 on level 2 ----------
  // the customer's own example: «у кролика 6 грядок, морковка выросла на 4 — сколько ещё посадить? Ответила — грядки засажены»
  { id: 'job_plot_empty', levels: [1, 2],
    draw: (p, rng) => (p.planted >= 1 && p.beds > p.planted ? { n: { n: p.beds, m: p.planted }, who: p.guests.length ? pickOf(p.guests, rng) : null } : null),
    terms: (n) => [{ n: n.n, sign: 1, emoji: BED }, { n: n.m, sign: -1, emoji: SPROUT }],
    change: (d) => ({ kind: 'plant', n: d.n.n - d.n.m, plant: d.who ? GUEST_PLANT[d.who] : 'carrot' }),
    uk: '{who} хоче, щоб на всіх грядках щось росло. На ділянці {n:bed}, на {m} уже росте. На скількох грядках ще посадити?',
    ru: '{who} хочет, чтобы на всех грядках что-то росло. На участке {n:bed}, на {m} уже растёт. На скольких грядках ещё посадить?' },
  { id: 'job_plot_seeds', levels: [1, 2],
    draw: (p, rng) => (seedsIn(p) >= 1 ? { n: { s: seedsIn(p), k: randInt(2, 5, rng) } } : null),
    terms: (n) => [{ n: n.s, sign: 1, emoji: SEED }, { n: n.k, sign: 1, emoji: SEED }],
    change: (d, p) => ({ kind: 'seeds', n: d.n.k, plant: mostHeld(p) }),
    uk: 'У тебе {s:seed}. Кіт дає ще {k}. Скільки насінин у тебе буде?',
    ru: 'У тебя {s:seed}. Кот даёт ещё {k}. Сколько семечек у тебя будет?' },
  { id: 'job_plot_need', levels: [1, 2],
    draw: (p) => { const e = p.beds - p.planted, s = seedsIn(p); return s >= 1 && e > s ? { n: { e, s } } : null; },
    terms: (n) => [{ n: n.e, sign: 1, emoji: BED }, { n: n.s, sign: -1, emoji: SEED }],
    change: (d, p) => ({ kind: 'seeds', n: d.n.e - d.n.s, plant: mostHeld(p) }),
    uk: 'Порожніх грядок — {e}, а насінин у тебе {s}. Скільки насінин не вистачає, щоб засадити всі?',
    ru: 'Пустых грядок — {e}, а семечек у тебя {s}. Сколько семечек не хватает, чтобы засадить все?' },
  { id: 'job_plot_crowd', levels: [1, 2],
    draw: (p) => (p.guests.length >= 1 && p.pets.length >= 1 ? { n: { g: p.guests.length, p: p.pets.length }, who: p.guests[0] } : null),
    terms: (n, d) => [{ n: n.g, sign: 1, emoji: GUEST_EMOJI[d.who!] }, { n: n.p, sign: 1, emoji: PET }],
    change: () => ({ kind: 'treat', n: 0, who: 'all' }),
    uk: 'На галявині живуть {g:guest} і {p:pet}. Кіт хоче пригостити кожного. Скільки смаколиків треба?',
    ru: 'На поляне живут {g:guest} и {p:pet}. Кот хочет угостить каждого. Сколько угощений нужно?' },
  { id: 'job_plot_store', levels: [1, 2],
    draw: (p, rng) => {
      // two plants in the store whose guests have come: the treat goes to them
      const held = GARDEN_PLANTS.filter((x) => (p.crops[x] ?? 0) >= 1 && p.guests.some((g) => GUEST_PLANT[g] === x));
      if (held.length < 2) return null;
      const a = pickOf(held, rng), b = pickOf(held.filter((x) => x !== a), rng);
      return { n: { a: p.crops[a]!, b: p.crops[b]! }, words: { A: a, B: b } };
    },
    terms: (n, d) => [{ n: n.a, sign: 1, emoji: CROP_EMOJI[d.words!.A as GardenPlant] }, { n: n.b, sign: 1, emoji: CROP_EMOJI[d.words!.B as GardenPlant] }],
    change: (d, p) => ({ kind: 'treat', n: 0, who: p.guests.filter((g) => GUEST_PLANT[g] === d.words!.A || GUEST_PLANT[g] === d.words!.B) }),
    uk: 'У коморі {a:@A} і {b:@B}. Скільки їх разом?',
    ru: 'В кладовой {a:@A} и {b:@B}. Сколько их вместе?' },
  // ---------- level 3: equal parts ----------
  { id: 'job_plot_each', levels: [3],
    draw: (p, rng) => (p.guests.length >= 2 ? { n: { g: p.guests.length, k: randInt(2, 5, rng) } } : null),
    terms: (n) => times(n.g, { n: n.k, sign: 1, emoji: TREAT }), tempting: (n) => [n.g + n.k],
    change: () => ({ kind: 'treat', n: 0, who: 'all' }),
    uk: 'Кожен із {g} гостей хоче по {k:treat}. Скільки смаколиків приготувати?',
    ru: 'Каждый из {g} гостей хочет по {k:treat}. Сколько угощений приготовить?' },
  // ---------- level 4: two actions ----------
  { id: 'job_plot_plan', levels: [4],
    draw: (p) => { const s = seedsIn(p); return p.planted >= 1 && s >= 1 && p.beds - p.planted > s ? { n: { n: p.beds, m: p.planted, s } } : null; },
    terms: (n) => [{ n: n.n, sign: 1, emoji: BED }, { n: n.m, sign: -1, emoji: SPROUT }, { n: n.s, sign: -1, emoji: SEED }],
    tempting: (n) => [n.n - n.m, n.n - n.s],
    change: (d, p) => ({ kind: 'seeds', n: d.n.n - d.n.m - d.n.s, plant: mostHeld(p) }),
    uk: 'На ділянці {n:bed}, на {m} уже росте. У тебе {s:seed}. Скільки насінин ще треба, щоб засадити всі грядки?',
    ru: 'На участке {n:bed}, на {m} уже растёт. У тебя {s:seed}. Сколько семечек ещё нужно, чтобы засадить все грядки?' },
  // ---------- level 5: two actions and a number too many (her pets, or her guests) ----------
  { id: 'job_plot_plan_extra', levels: [5],
    draw: (p) => {
      const s = seedsIn(p), x = p.pets.length || p.guests.length;
      if (!(p.planted >= 1 && s >= 1 && p.beds - p.planted > s && x >= 1)) return null;
      return { n: { n: p.beds, m: p.planted, s, x }, words: { X: p.pets.length ? 'pet' : 'guest' } };
    },
    terms: (n) => [{ n: n.n, sign: 1, emoji: BED }, { n: n.m, sign: -1, emoji: SPROUT }, { n: n.s, sign: -1, emoji: SEED }, { n: n.x, sign: 1, emoji: PET, extra: true }],
    tempting: (n) => [n.n - n.m - n.s + n.x, n.n - n.m],
    change: (d, p) => ({ kind: 'seeds', n: d.n.n - d.n.m - d.n.s, plant: mostHeld(p) }),
    uk: 'На ділянці {n:bed}, на {m} уже росте. У тебе {s:seed}. А ще на галявині живуть {x:@X}. Скільки насінин ще треба, щоб засадити всі грядки?',
    ru: 'На участке {n:bed}, на {m} уже растёт. У тебя {s:seed}. А ещё на поляне живут {x:@X}. Сколько семечек ещё нужно, чтобы засадить все грядки?' },
];

/** The text of a task of her plot: the guest's name, the words of its plants, then the numbers (./jobs.ts `textOf`). */
function plotText(text: string, lang: 'uk' | 'ru', d: Drawn): string {
  const named = text.replace('{who}', NAMES[d.who ?? 'cat'][lang]).replace(/@(\w+)/g, (_, k: string) => {
    const w = d.words?.[k];
    if (!w) throw new Error(`no word "${k}" for the text "${text}"`);
    return w;
  });
  return textOf(named, lang, d.n);
}

/** The largest number of a level: 10 on the first, 20 on the others. */
const capOf = (level: number) => (level <= 1 ? 10 : JOB_MAX);
/** Whether the terms keep to the cap: each number, each sum on the way; the answer 1 or more. */
function within(terms: readonly Term[], cap: number): boolean {
  let sum = 0;
  for (const t of terms) {
    if (t.n > cap) return false;
    if (t.extra) continue;
    sum += t.sign * t.n;
    if (sum < 0 || sum > cap) return false;
  }
  return answerOf(terms) >= 1;
}

/** A task of her plot and the change its right answer makes. */
export interface PlotTask { spec: RiddleSpec; change: PlotDo }

/**
 * A task of her plot for `level` (the skill «Задачі»): of the tasks of that level her plot holds, one drawn by `rng` -
 * not `avoid` (the last one) while another is held; none held on the level - the nearest level below; none at all - null
 * (the orders of ./jobs.ts then).
 */
export function plotJobOf(level: number, p: PlotNow, rng: Rng, avoid: string | null = null): PlotTask | null {
  for (let l = Math.min(level, 5); l >= 1; l--) {
    const held: { job: PlotJob; d: Drawn; terms: Term[] }[] = [];
    for (const job of PLOT_JOBS.filter((j) => j.levels.includes(l))) {
      const d = job.draw(p, rng);
      if (!d) continue;
      const terms = job.terms(d.n, d);
      if (within(terms, capOf(l))) held.push({ job, d, terms });
    }
    if (!held.length) continue;
    const others = held.filter((h) => h.job.id !== avoid);
    const { job, d, terms } = pickOf(others.length ? others : held, rng);
    const spec = jobSpec(level, job.id, plotText(job.uk, 'uk', d), plotText(job.ru, 'ru', d), terms, job.tempting?.(d.n) ?? [], rng);
    return { spec, change: job.change(d, p) };
  }
  return null;
}
