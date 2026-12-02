/**
 * The recipe of the day at the cauldron (Season 2, step 3, part A; LEARN-39, docs/18-season-2-step3.md; the customer's
 * word of 2026-12-02: «„рецепт дня“: прочитать и сложить находки по порядку, 3 ⭐, настоящая варка по рецепту - тратит
 * находки»). Once a day the card of the cauldron offers one recipe it shows that the stash can brew now and whose potion
 * has room in the stock; she reads it and puts its finds in, in order, on the panel (./tasks/recipe.ts). Solved, the
 * cauldron brews it for real - the finds spent as the cauldron spends them, a fruit of the garden or a dew drop standing in
 * as there (./cauldron.ts) - the potion goes into the stock and she has 3 ⭐. A task closed or a recipe no longer brewable
 * spends nothing; the recipe is offered again that day until it is brewed.
 * Recorded to `read` (its level moved), noted for `series` (the order). The day it was brewed is an optional field of the
 * save (`recipeDay`), kept as the save keeps every field it does not know (src/core/save.ts).
 */
import type { Save } from '../core/save';
import { createRng } from '../core/rng';
import { canBrew, finishBrew, kindsOfRecipe, openWorlds, putIn, roomFor, shownRecipes, sourcesFor, startBrew, type Recipe } from './cauldron';
import { COLLECT_KINDS, type CollectKind } from './collections';
import { dayKey } from './playtime';
import { levelFor, recordTask } from './skills';
import { WRITTEN, recipeExample, recipesFor } from './tasks/recipe';
import { answerOf, showTask, type TaskResult } from './taskviews/panel';
import type { Game } from './context';

/** The save with the day its recipe of the day was brewed. */
export type RecipeDaySave = Save & { recipeDay?: string };

/** The level of `read` a recipe is read on: two steps on 3 and below, three on 4, four on 5. */
export const recipeLevel = (s: Save) => Math.max(3, levelFor(s, 'read'));

/**
 * The recipe of the day `day`, or null: brewed today already, or no recipe written out that the card shows, the stash can
 * brew and the stock has room for. Of those, the ones nearest to her level of reading; one of them by the day, not by the
 * game's randomness - the same all day while the stash allows it.
 */
export function recipeOfDay(s: Save, day: string): Recipe | null {
  if ((s as RecipeDaySave).recipeDay === day) return null;
  const can = shownRecipes(s, WRITTEN).filter((r) => canBrew(s, r) && roomFor(s, r));
  if (!can.length) return null;
  const near = recipesFor(recipeLevel(s), can);
  return near[Math.floor(createRng(`recipe-${day}`)() * near.length)];
}

/**
 * Brews `r` from the stash as the card does when its finds are put in one by one, each kind of its closest source first
 * (the find itself, its fruit, a dew drop); false - the stash cannot, nothing spent.
 */
export function brewRecipe(s: Save, r: Recipe): boolean {
  if (!canBrew(s, r) || !roomFor(s, r)) return false;
  const b = startBrew(r);
  for (const k of kindsOfRecipe(r)) {
    for (let i = 0; i < (r.need[k] ?? 0); i++) {
      if (!sourcesFor(r, k).some((x) => putIn(s, b, x) === 'put')) return false;
    }
  }
  return finishBrew(s, b);
}

/**
 * The recipe of the day as a task of the panel, through the game's way of a task (`g.task`): the cat asks it; solved, it
 * is recorded, the cauldron brews and gives 3 ⭐, and the day is marked. Its result, for the card.
 */
export async function runRecipeTask(g: Game, r: Recipe): Promise<TaskResult> {
  const s = g.save as RecipeDaySave;
  const open = openWorlds(s), known = (Object.keys(COLLECT_KINDS) as CollectKind[]).filter((k) => open.has(COLLECT_KINDS[k].world));
  const spec = recipeExample(recipeLevel(s), r, g.rng, known);
  const res = await g.task(() => showTask(spec, g.hooksFor('🐱')));
  g.plan.done(spec, res);
  if (!res.solved) return res;
  recordTask(s, 'read', res.wrong, res.helped === true, { type: 'recipe', ...answerOf(res) });
  if (brewRecipe(s, r)) {
    s.recipeDay = dayKey(new Date());
    g.addStars(3, g.above(g.hero.root.position, 1.4));
  }
  g.persist();
  return res;
}
