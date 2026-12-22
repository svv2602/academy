/**
 * A resident's own task (the customer's plan of 2026-12-11, item 1 «житель — одна задача»; texts «тексты ок» the same
 * day): of the questions of the panel a chain asked, one stays - the resident's own funny word problem, its story of its
 * trouble (src/s3/resident-tales.ts), on the level of the skill «Задачі». It stands where the first question of the
 * chain stood; the deeds of the world stay as they were. Its stars are those of the questions it took the place of, so
 * a chain pays as before; the questions go to its games again (CharacterDef.plays).
 */
import type { Rng } from '../core/rng';
import type { Save } from '../core/save';
import { residentTale } from '../s3/resident-tales';
import { recentShare } from './planner';
import { LEVELS, levelFor } from './skills';
import { freshTale, riddleExample, taleFits, talesFor, type RiddleSpec } from './tasks/riddle';
import { NO_CAPS, type NumberCaps } from './tasks/number-cap';
import type { CharacterDef } from './world';

/** The step of a chain that asks the resident's own story (CharacterDef.steps). */
export const TALE_STEP = 'tale';
/** The skill of the story: «Задачі». */
export const TALE_SKILL = 'problems' as const;

/**
 * The level of a resident's story: the skill's own, or one above (to the top of the skill) while its last answers are
 * all clean - the rule of «А складніше» (LEARN-28) without the question: the chain no longer asks it, the story is picked
 * by her level already. A level fixed by the parents is kept as it is.
 */
export function taleLevel(save: Save): { level: number; up: boolean } {
  const level = levelFor(save, TALE_SKILL);
  const fixed = save.fixed[TALE_SKILL];
  const up = !(typeof fixed === 'number' && fixed > 0) && recentShare(save, TALE_SKILL) === 1 && level < LEVELS[TALE_SKILL][1];
  return { level: up ? level + 1 : level, up };
}

/**
 * The resident's own story on `level`, else its own of the nearest level below, that keeps to `caps`: the child is to
 * help the one who asks with its own trouble (the audit of 2026-12-22), not with a neighbour's from another world.
 */
function ownWithin(who: string, level: number, caps: NumberCaps) {
  for (let l = level; l >= 1; l--) {
    const own = residentTale(who, l);
    if (own && taleFits(own, caps)) return own;
  }
  return null;
}

/**
 * The task of the story of resident `who` on `level`: its own story (of that level or below), else one of the shared
 * ones; its numbers within her addition and subtraction (`caps`, ./tasks/number-cap.ts).
 */
export function ownTale(who: string, level: number, rng: Rng, caps: NumberCaps = NO_CAPS, recent: readonly string[] = []): RiddleSpec {
  return riddleExample(level, ownWithin(who, level, caps) ?? freshTale(talesFor(level, caps), rng, recent), rng, caps);
}

/** Steps that are no deed of the world: the story and the part (a resident with nothing else has only its story). */
const NOT_A_DEED = new Set<string>([TALE_STEP, 'part']);

/** Whether the chain has a deed of its own in the world (a step that is not the story and not the part). */
export const hasDeed = (c: Pick<CharacterDef, 'steps'>): boolean => c.steps.some((s) => !NOT_A_DEED.has(s));

/** The world's flag of a save that had paid the story of the chain `id` before it left: its stars are not paid again by the first deed (`moveDropped`). */
export const talePaidFlag = (id: string) => `tale_paid_${id}`;

/** The index of the step that pays the stars of the story the chain no longer asks: the first deed (-1: none). */
export const deedStep = (c: Pick<CharacterDef, 'steps'>): number => c.steps.findIndex((s) => !NOT_A_DEED.has(s));

/** How many times three stars the step `k` of the chain pays (`talePaid`: the save had the story done and paid before, `talePaidFlag`): once, and the story's own where the story left (`taleStars` / 3: the calls of addStars keep their literal 3, src/game/no-penalties.test.ts). */
export const stepPays = (c: Pick<CharacterDef, 'steps' | 'taleStars'>, k: number, talePaid = false): number => 1 + (c.taleStars && !talePaid && k === deedStep(c) ? c.taleStars / 3 : 0);

/**
 * The chain without its story (A3c, the customer's word of 2026-12-15: «в мирах количество заданий уменьшить»): a resident
 * with a deed of its own in the world (`hasDeed`) is told of its trouble by the deed, not by a funny word problem too; the
 * ones with only the story keep it. `keep` - ids that keep their story whatever. The texts by the index of a step
 * (`asks`, `solved`) lose the story's entry; `was` keeps the chain as it was, `taleStars` what the story paid.
 */
export function lighten<T extends Pick<CharacterDef, 'id' | 'steps' | 'plays' | 'asks' | 'solved' | 'was' | 'taleStars'>>(list: readonly T[], keep: readonly string[] = []): T[] {
  return list.map((c) => {
    const at = c.steps.indexOf(TALE_STEP);
    if (at < 0 || !hasDeed(c) || keep.includes(c.id)) return c;
    const out = <X,>(a?: readonly X[]) => a?.filter((_, i) => i !== at);
    return { ...c, steps: c.steps.filter((_, i) => i !== at), asks: out(c.asks), solved: out(c.solved), was: c.steps, taleStars: 3 * taleQuestions(c) };
  });
}

/** How many questions the story took the place of (one at least): it pays three stars for each, as they did. */
export const taleQuestions = (c: Pick<CharacterDef, 'plays'>): number => Math.max(1, c.plays?.length ?? 1);
