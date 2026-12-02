/**
 * The recipe of the day (Season 2, step 3, part A; LEARN-39, docs/18-season-2-step3.md; the customer's word of 2026-12-02:
 * «„рецепт дня“: прочитать и сложить находки по порядку, 3 ⭐, настоящая варка по рецепту - тратит находки»): a recipe of
 * the cauldron written out in Ukrainian, a sentence a step - "Спочатку — два жолуді. Потім — одна пірʼїнка." The panel
 * shows a pot and the finds of the recipe with one or two more; she puts them in by tapping, in the order read. A find
 * not asked now (another kind, or the right kind out of turn) is a mistake: it stays, nothing is spent.
 * This is the task; the brewing itself - the finds spent, the potion into the stock - is the cauldron's, once it is
 * solved (src/game/recipe-day.ts). How hard - by the level of `read`: the recipe of the day is the one whose number of
 * steps is nearest to the level (3 - two steps, 4 - three); on level 5 a step of two is split in two, the second "ще
 * одна …" somewhere later.
 * Recorded to `read`, noted for `series` (the order) as well, its level not moved.
 */
import { shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import { RECIPES, kindsOfRecipe, type Recipe } from '../recipes';
import type { CollectKind } from '../collections';
import { RECIPE_WORDS, STEP_WORDS, type FindForms, type RecipeKind } from '../../s2/recipe-words';
import type { Hint, Spec, TaskModel } from './types';

/** A step: the kind and how many to put in, and the form it is named by. */
export interface RecipeStep { kind: RecipeKind; n: number; form: keyof FindForms }
export interface RecipeBody {
  recipe: string;
  steps: RecipeStep[];
  /** The recipe written out, a sentence a step. */
  uk: string[]; ru: string[];
  /** The finds on the panel, in their order: those of the recipe and one or two more. */
  options: RecipeKind[];
  /** The skill noted besides `read` (its level not moved): the order of things. */
  also: 'series';
}
export type RecipeSpec = Spec<'recipe', RecipeBody>;
/** Where she is: the step, and how many of it are in. */
export interface RecipeState { step: number; got: number }

const HINT: Hint = { rungs: [
  { key: null, steps: [{ do: 'readAlong' }] },
  { key: 'h2_note', steps: [{ do: 'slowly' }, { do: 'numberSteps' }] },
  { key: 'h3_show', steps: [{ do: 'pulseNext' }] },
] };

const isWritten = (k: CollectKind): k is RecipeKind => Object.hasOwn(RECIPE_WORDS, k);
/** The recipes a recipe of the day may be: every kind of it has its written forms. */
export const WRITTEN = RECIPES.filter((r) => kindsOfRecipe(r).every(isWritten));
/** The number of steps the level of `read` asks for: 3 - two, 4 - three, 5 - four (a step split). */
export const stepsAt = (level: number) => Math.min(4, Math.max(2, level - 1));

/** The sentences of `steps` in `lang`. */
export function writeOut(steps: readonly RecipeStep[], lang: 'uk' | 'ru'): string[] {
  const when = STEP_WORDS[lang][steps.length];
  return steps.map((s, i) => `${when[i]} — ${(RECIPE_WORDS[s.kind][lang] as FindForms)[s.form]}.`);
}

/** The steps of `recipe` on `level`: its kinds in an order from `rng`; on level 5 a step of two split in two, apart. */
export function stepsOf(recipe: Recipe, level: number, rng: Rng): RecipeStep[] {
  const steps: RecipeStep[] = shuffle(kindsOfRecipe(recipe).filter(isWritten), rng)
    .map((kind) => ({ kind, n: recipe.need[kind] ?? 1, form: (recipe.need[kind] === 2 ? 2 : 1) as keyof FindForms }));
  if (level >= 5 && steps.length < 4) {
    const i = steps.findIndex((s) => s.n === 2 && 'more' in RECIPE_WORDS[s.kind].uk);
    if (i >= 0) {
      // the split step goes first, its second half after one of the other steps (the order was drawn anyway)
      const [split] = steps.splice(i, 1);
      steps.unshift({ ...split, n: 1, form: 1 });
      const at = 2 + Math.floor(rng() * (steps.length - 1));
      steps.splice(at, 0, { kind: split.kind, n: 1, form: 'more' });
    }
  }
  return steps;
}

/**
 * The task of `recipe` on `level`: its order, the finds more and the order on the panel from `rng`. The finds more are
 * of `known` (at the cauldron: the kinds of the worlds open - never a find of a world she has not seen); all by default.
 */
export function recipeExample(level: number, recipe: Recipe, rng: Rng, known: readonly CollectKind[] = Object.keys(RECIPE_WORDS) as RecipeKind[]): RecipeSpec {
  const steps = stepsOf(recipe, level, rng);
  const mine = [...new Set(steps.map((s) => s.kind))];
  const more = shuffle(known.filter((k): k is RecipeKind => isWritten(k) && !mine.includes(k)), rng).slice(0, mine.length >= 3 ? 1 : 2);
  return {
    type: 'recipe', level, prompt: 'q_recipe', hint: HINT,
    body: { recipe: recipe.id, steps, uk: writeOut(steps, 'uk'), ru: writeOut(steps, 'ru'), options: shuffle([...mine, ...more], rng), also: 'series' },
  };
}

/** The recipes whose number of steps is nearest to what `level` asks. */
export function recipesFor(level: number, recipes: readonly Recipe[] = WRITTEN): Recipe[] {
  const want = Math.min(3, stepsAt(level));            // a recipe has two or three kinds; level 5 splits one
  const best = Math.min(...recipes.map((r) => Math.abs(kindsOfRecipe(r).length - want)));
  return recipes.filter((r) => Math.abs(kindsOfRecipe(r).length - want) === best);
}

export function generate(level: number, rng: Rng): RecipeSpec {
  const list = recipesFor(level);
  return recipeExample(level, list[Math.floor(rng() * list.length)], rng);
}

export const recipe: TaskModel<RecipeSpec, RecipeState, number> = {
  generate,
  start: () => ({ step: 0, got: 0 }),
  answer(s, st, i) {
    const now = s.body.steps[st.step];
    if (!now || s.body.options[i] !== now.kind) return 'wrong';
    if (++st.got < now.n) return 'step';
    st.step++; st.got = 0;
    return st.step === s.body.steps.length ? 'right' : 'step';
  },
  // the find of each step left, as many as it asks
  solution: (s, st) => s.body.steps.slice(st.step).flatMap((p, k) =>
    Array.from({ length: k === 0 ? p.n - st.got : p.n }, () => s.body.options.indexOf(p.kind))),
};
