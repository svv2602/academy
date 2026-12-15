/**
 * The recipes of the cauldron (PLAY-26, ./cauldron.ts): what each gives and asks. Data only - a task may read them (the
 * recipe of the day, ./tasks/recipe.ts) without the shop, the pets and their sounds that the cauldron brings in.
 */
import type { CollectKind } from './collections';
import type { PotionId } from './shop';

/** A recipe: what it gives and how many finds of each kind it asks. */
export interface Recipe {
  readonly id: string; readonly gives: PotionId; readonly need: Readonly<Partial<Record<CollectKind, number>>>;
  /**
   * The fruits of the garden by the Tree that may stand in for a find of their world (src/game/garden.ts; the customer's
   * word of 2026-11-28, README §6: the harvest is the cauldron's mixed recipes'): `{ butterfly: 'fairyflower' }` - a
   * fairy flower counts as a butterfly. Only the mixed recipes, only for the find of another world than the potion's.
   */
  readonly alt?: Readonly<Partial<Record<CollectKind, CollectKind>>>;
  /** How many potions it makes (a strong recipe, PLAY-41: 3); unset - one. Set only on a strong recipe: it is what makes one strong. */
  readonly makes?: number;
  /**
   * How many potions a plain recipe makes, when more than one: the plain potions of the worlds make two (the lead's way to
   * the wings, the customer's «ок, делаем» of 2026-12-14) - one for a place or a resident who asks it, one for the wings.
   */
  readonly brews?: number;
}

/** The recipes: the four potions of the worlds, each from the finds of its own world and one of the world before it. */
export const RECIPES: readonly Recipe[] = [
  // the potions of the worlds (the customer's word of 2026-12-15: four recipes, three common finds of the world - the common
  // tier of src/game/collections.ts - and one of the world before it, no star dust, no rare or special find): each opens a place of its world, is asked by a resident, and buys the
  // world's wings (./world-wings.ts); two of each - a plain brew makes two
  { id: 'firefly', gives: 'firefly', brews: 2, need: { cone: 3, butterfly: 1 } },
  { id: 'bubbles', gives: 'bubbles', brews: 2, need: { shell: 3, cone: 1 } },
  { id: 'light', gives: 'light', brews: 2, need: { lollipop: 3, shell: 1 } },
  { id: 'cloud', gives: 'cloud', brews: 2, need: { cloudlet: 3, lollipop: 1 } },
];
/** How many potions a recipe makes. */
export const makesOf = (r: Recipe): number => r.makes ?? r.brews ?? 1;
/** The kinds a recipe asks, in its order. */
export const kindsOfRecipe = (r: Recipe) => Object.keys(r.need) as CollectKind[];
