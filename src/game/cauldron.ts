/**
 * The cauldron (PLAY-26, the customer's word of 2026-11-21): the finds of the stash (src/game/stash.ts) brewed into
 * potions by recipes drawn in pictures. It stands by the Great Tree, outside the worlds, and takes the finds of every
 * world; a recipe is shown only once every world of its kinds is open (a world is open once the save has its part),
 * so a child never sees a recipe she cannot make. Brewing is no task: a find put in that the recipe does not ask is
 * refused and nothing is spent; the finds put in are spent only when the potion is done, so stopping half way costs
 * nothing. The potion goes to the stock of the shop's potions (PLAY-23, `supplies`, up to STOCK_MAX).
 */
import type { Save } from '../core/save';
import { COLLECT_KINDS, tierOf, type CollectKind } from './collections';
import { STOCK_MAX, WORLD_POTION_IDS, stock, type WorldPotionId } from './shop';
import { wishedPotions } from './potion-wish';
import { canSpend, inStash, spend, type Need } from './stash';
import { RECIPES, kindsOfRecipe, makesOf, type Recipe } from './recipes';

// The recipes themselves - their list, what each asks and makes - live in ./recipes.ts: data a task may read (the recipe
// of the day, ./tasks/recipe.ts) without the shop and its sounds.
export { RECIPES, kindsOfRecipe, makesOf, type Recipe };

/** Whether the stock of its potion has room for what a recipe makes (no more than STOCK_MAX: else it is refused, nothing spent). */
export const roomFor = (s: Pick<Save, 'supplies'>, r: Recipe): boolean => stock(s as Save, r.gives) + makesOf(r) <= STOCK_MAX;

/**
 * The potions of the worlds wait for their places (the lead, 2026-11-29: a potion that promises a place the world has
 * not yet must not show): off - their recipes are never shown, the residents never ask them. On since every place is
 * in (forest, sea, Sweet Land, sky: 2026-11-30); off again only for a check of the game without them.
 */
export const WORLD_POTIONS = { on: true };
const hidden = (r: Recipe) => !WORLD_POTIONS.on && (WORLD_POTION_IDS as readonly string[]).includes(r.gives);

/** The worlds open in this save: those with a part of their own. */
export const openWorlds = (s: Pick<Save, 'worlds'>): ReadonlySet<string> => new Set(Object.keys(s.worlds ?? {}));
/** The recipes she may see: every kind of each from an open world. */
export function shownRecipes(s: Pick<Save, 'worlds'>, recipes: readonly Recipe[] = RECIPES): Recipe[] {
  const open = openWorlds(s);
  return recipes.filter((r) => !hidden(r) && kindsOfRecipe(r).every((k) => open.has(COLLECT_KINDS[k].world)));
}

/**
 * A potion being brewed: the recipe, how many are in for each of its kinds (`put`, a fruit standing in counted for the
 * kind it stands for) and of which finds of the stash they are (`from`: what is spent when it is done).
 */
export interface Brew {
  readonly recipe: Recipe; readonly put: Partial<Record<CollectKind, number>>; readonly from?: Partial<Record<CollectKind, number>>;
  /** Of `put`, how many of each kind are dew drops standing in (PLAY-41): a drop gives its place up to the find itself. */
  readonly wild?: Partial<Record<CollectKind, number>>;
}
export const startBrew = (recipe: Recipe): Brew => ({ recipe, put: {}, from: {}, wild: {} });
const need = (b: Brew): Need => b.recipe.need as Need;

/** How many of `kind` are still to put in. */
export const stillToPut = (b: Brew, kind: CollectKind) => (b.recipe.need[kind] ?? 0) - (b.put[kind] ?? 0);
/** Whether every find of the recipe is in. */
export const brewReady = (b: Brew) => kindsOfRecipe(b.recipe).every((k) => stillToPut(b, k) <= 0);
/** The find that stands in for any one common or rare find of a recipe (PLAY-41): the dew drop of the Great Tree. */
export const WILD: CollectKind = 'dew';
/**
 * What may go into a recipe for its kind `k`, the closest first: the kind itself, then the fruit standing in for it, then
 * the dew drop - for a common or rare kind, never for a special one (PLAY-41). The one place that says what fills a kind.
 */
export const sourcesFor = (r: Recipe, k: CollectKind): CollectKind[] =>
  [k, ...(r.alt?.[k] ? [r.alt[k]!] : []), ...(tierOf(k) !== 'special' && k !== WILD ? [WILD] : [])];
/** The kind of the recipe a find of `kind` goes for (its first kind it is a source of); null - not asked. */
export const forKind = (r: Recipe, kind: CollectKind): CollectKind | null => kindsOfRecipe(r).find((k) => sourcesFor(r, k).includes(kind)) ?? null;
/** How many of the recipe's kind `k` the stash can give: of its sources. */
export const haveFor = (s: Pick<Save, 'stash'>, r: Recipe, k: CollectKind) => sourcesFor(r, k).reduce((a, x) => a + inStash(s, x), 0);
/**
 * Whether the stash holds the recipe whole: each kind filled from its sources, the closest first, a find of the stash
 * counted for one kind only (a source shared by several kinds is not counted twice).
 */
export function canBrew(s: Pick<Save, 'stash'>, r: Recipe): boolean {
  const used: Record<string, number> = {};
  return kindsOfRecipe(r).every((k) => {
    let want = r.need[k] ?? 0;
    for (const x of sourcesFor(r, k)) {
      const take = Math.min(want, inStash(s, x) - (used[x] ?? 0));
      if (take > 0) { used[x] = (used[x] ?? 0) + take; want -= take; }
    }
    return want <= 0;
  });
}

/**
 * One find of `kind` put in: 'put' - in; 'refused' - the recipe does not ask it nor a kind it stands in for (or no more
 * of it), or the stash has no more of it than is in already, or the stock of the potion is full; nothing is spent.
 */
export function putIn(s: Pick<Save, 'stash' | 'supplies'>, b: Brew, kind: CollectKind): 'put' | 'refused' {
  const r = b.recipe, from = (b.from ?? b.put) as Record<string, number>, put = b.put as Record<string, number>, wild = b.wild as Record<string, number> | undefined;
  const kinds = kindsOfRecipe(r).filter((k) => sourcesFor(r, k).includes(kind));
  if (!kinds.length || inStash(s, kind) <= (from[kind] ?? 0) || !roomFor(s, r)) return 'refused';
  // the first of its kinds with room; else a kind of its own a dew drop holds, the drop moved to another kind with room
  let k = kinds.find((x) => stillToPut(b, x) > 0);
  if (!k && kind !== WILD && wild) {
    const held = kinds.find((x) => (wild[x] ?? 0) > 0), to = kindsOfRecipe(r).find((x) => stillToPut(b, x) > 0 && sourcesFor(r, x).includes(WILD));
    if (held && to) { wild[held]--; put[held]--; wild[to] = (wild[to] ?? 0) + 1; put[to] = (put[to] ?? 0) + 1; k = held; }
  }
  if (!k) return 'refused';
  put[k] = (put[k] ?? 0) + 1;
  if (kind === WILD && kind !== k && wild) wild[k] = (wild[k] ?? 0) + 1;
  if (b.from) (b.from as Record<string, number>)[kind] = (b.from[kind] ?? 0) + 1;
  return 'put';
}

/**
 * The potion done: the finds put in taken from the stash, its potions (one, three of a strong recipe) into the stock and the recipe marked brewed (the
 * book's page «Рецепти»); false - not ready, nothing done.
 */
export function finishBrew(s: Pick<Save, 'stash' | 'supplies' | 'brewed'>, b: Brew): boolean {
  const took = (b.from ?? need(b)) as Need;
  if (!brewReady(b) || !canSpend(s, took) || !roomFor(s, b.recipe)) return false;
  spend(s, took);
  const st = (s.supplies ??= {});
  st[b.recipe.gives] = stock(s as Save, b.recipe.gives) + makesOf(b.recipe);
  const done = (s.brewed ??= []);
  if (!done.includes(b.recipe.id)) done.push(b.recipe.id);
  return true;
}

/** Has she brewed this recipe at least once (the book's page «Рецепти»: in colour; else a silhouette)? */
export const wasBrewed = (s: Pick<Save, 'brewed'>, r: Recipe): boolean => s.brewed?.includes(r.id) ?? false;

/**
 * The cauldron calls (the cauldron made more seen, the customer's word of 2026-11-28): the first recipe she may see
 * whose finds the stash holds and whose potion is not at STOCK_MAX - its brew glows the potion's colour in the hub, the
 * cat says so as she comes in and its sparkles lead there (after a new world and a dozing arch, src/worlds/hub/index.ts);
 * null - nothing to brew.
 */
export function brewable(s: Pick<Save, 'worlds' | 'stash' | 'supplies'>, recipes: readonly Recipe[] = RECIPES): Recipe | null {
  const can = shownRecipes(s, recipes).filter((r) => canBrew(s, r) && roomFor(s, r)), want = wishedPotions(s);
  // a potion she wants (PLAY-48, ./potion-wish.ts: the cat told of its place) is called to first
  return can.find((r) => want.includes(r.gives as WorldPotionId)) ?? can[0] ?? null;
}

/**
 * The recipe of a potion she wants (PLAY-48, ./potion-wish.ts) that the card shows and whose potion has room: the card
 * opens with it chosen, the nearest step to the place that waits for it. A plain recipe before a strong one; null - none.
 */
export function wishedRecipe(s: Pick<Save, 'worlds' | 'supplies'>, recipes: readonly Recipe[] = RECIPES): Recipe | null {
  const want = wishedPotions(s);
  return shownRecipes(s, recipes).find((r) => want.includes(r.gives as WorldPotionId) && roomFor(s, r)) ?? null;
}
