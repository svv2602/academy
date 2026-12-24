/**
 * «Перевір мене!» (the customer's «да» of 2026-12-24): about every fifth example of addition or take away comes worked
 * out by the cat already - his answer stands on the panel, and she says whether it is right: «Правильно», or «Виправити»
 * and the right number. He is right about once in three; his mistakes are those a child makes (one too many or too few, a
 * ten lost, "+" taken for "−"). It takes the place of an example, it is not added to them; the stars are the same.
 *
 * Only this answer of his may be wrong, and he asks to have it checked: a hint of the cat is always true.
 *
 * Never checked: an example she asked for above her level (LEARN-28) and one that comes back after a mistake (LEARN-11) -
 * there a wrong number beside it would only confuse. The show: ./taskviews/check.ts. The count is kept in the save
 * (`save.catCheck`), so a short session goes on with it; every random choice comes from the rng given (ARCH-08), and none
 * is drawn for an example that is not checked.
 */
import type { Rng } from '../core/rng';
import type { Save } from '../core/save';
import { pick } from '../core/util';
import type { TaskSpec } from './tasks/index';
import type { AddSpec } from './tasks/add';
import type { SubSpec } from './tasks/sub';
import { MAX } from './tasks/add';
import { isTens, TENS_FROM } from './tasks/tens';
import type { CatCheck } from './tasks/types';

/** One example of so many is the cat's to be checked. */
export const EVERY = 5;
/** A save that has none counted yet starts so far on: the first one comes with the second example, not the fifth. */
export const START = EVERY - 2;
/** How often the cat is right. */
export const RIGHT_SHARE = 1 / 3;

/**
 * The walkthrough's lever (?debug only, src/game/debug.ts `__game.check`): `held` - never; `next` - the next example that
 * may be checked is, the cat right or wrong as named. In the game: not held, null.
 */
export const checkAuto: { held: boolean; next: 'right' | 'wrong' | null } = { held: false, next: null };

type Checked = AddSpec | SubSpec;
const mayBeChecked = (s: TaskSpec): s is Checked => s.type === 'add' || s.type === 'sub';
/** The largest number of the examples of a level: addition and take away have the same ladder. */
const top = (level: number) => MAX(level);
/** The largest number to choose of a level: the first ones have numbers up to 10 among their answers, as ./tasks/add.ts draws them. */
const reach = (level: number) => Math.max(10, top(level));

/** The wrong answers the cat may come to in `s`, the likeliest twice: never the right one, 0, or a number over the level's. */
export function slips(s: Checked): number[] {
  const { answer } = s.body, one = s.level === TENS_FROM ? 10 : 1;   // round tens: a 69 beside a 70 gives itself away
  const near = [answer - one, answer + one];
  // a ten lost or one too many: where the numbers have tens to mix up
  const far = isTens(s.level) ? [answer - 10, answer + 10] : [];
  // "+" taken for "−" and the other way
  const sign = s.type === 'add' ? Math.abs(s.body.a - s.body.b) : s.body.total + s.body.gone;
  return [...near, ...near, ...far, sign].filter((v) => v !== answer && v > 0 && v <= top(s.level));
}

/** The numbers to choose the right one from once the cat's `claim` is off: those of the task without it, as many as were there. */
export function choices(s: Checked, claim: number): number[] {
  const { answer, options } = s.body, one = s.level === TENS_FROM ? 10 : 1;
  const out = new Set(options.filter((v) => v !== claim));
  for (let d = one; out.size < options.length && d <= reach(s.level); d += one) {
    for (const v of [answer + d, answer - d]) if (v >= 0 && v <= reach(s.level) && v !== claim && out.size < options.length) out.add(v);
  }
  return [...out].sort((a, b) => a - b);
}

/** The cat's answer to `s`, right or wrong; an example with no likely mistake is one he has right. */
export function catCheckOf(s: Checked, rng: Rng, how: 'right' | 'wrong' | null = null): CatCheck {
  const right = how ? how === 'right' : rng() < RIGHT_SHARE;
  const wrong = right ? [] : slips(s);
  const claim = wrong.length ? pick(wrong, rng) : s.body.answer;
  return { claim, right: claim === s.body.answer, ask: rng() < 0.5 ? 'check_ask_1' : 'check_ask_2', options: choices(s, claim) };
}

/**
 * The example `spec` as the planner gives it: every EVERY-th that may be checked comes with the cat's answer and the
 * example written without a question (the cat asks his own); any other as it is.
 */
export function withCatCheck(save: Pick<Save, 'catCheck'>, spec: TaskSpec, rng: Rng): TaskSpec {
  if (checkAuto.held && checkAuto.next === null || !mayBeChecked(spec)) return spec;
  const n = (save.catCheck ?? START) + 1, how = checkAuto.next;
  if (n < EVERY && how === null) { save.catCheck = n; return spec; }
  save.catCheck = 0; checkAuto.next = null;
  const [a, b] = spec.type === 'add' ? [spec.body.a, spec.body.b] : [spec.body.total, spec.body.gone];
  return { ...spec, cond: { key: spec.type === 'add' ? 'cond_check_add' : 'cond_check_sub', vars: { a, b } }, check: catCheckOf(spec, rng, how) };
}
