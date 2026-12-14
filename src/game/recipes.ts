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

/**
 * The recipes: each potion of the shop from the finds of the fairy world, 3 or 4 finds (the shop asks 20-30 stars;
 * a find is a star when it is taken). Recipes mixing the worlds give potions the shop has not - they come with their
 * effects (the first: the rainbow, PLAY-26).
 */
export const RECIPES: readonly Recipe[] = [
  { id: 'speed', gives: 'speed', need: { mushroom: 2, feather: 1 } },
  { id: 'jump', gives: 'jump', need: { acorn: 2, feather: 1 } },
  { id: 'glow', gives: 'glow', need: { butterfly: 2, mushroom: 1 } },
  { id: 'funny', gives: 'funny', need: { mushroom: 1, acorn: 1, butterfly: 1 } },
  { id: 'compass', gives: 'compass', need: { feather: 2, butterfly: 2 } },
  // the first recipe of two worlds (the customer's word of 2026-11-21): a potion the shop has not - the rainbow
  { id: 'rainbow', gives: 'rainbow', need: { butterfly: 1, acorn: 1, treefeather: 1 }, alt: { butterfly: 'fairyflower' } },
  // the potions of the worlds (part C2 of the cauldron, the customer's word of 2026-11-28): two finds of its own world,
  // one of the world before it and a star dust (src/game/mystery-stars.ts); each opens a place of its world. Two of each:
  // the same potion opens the place or is asked by a resident, and buys the world's wings (./world-wings.ts)
  { id: 'firefly', gives: 'firefly', brews: 2, need: { berry: 2, butterfly: 1, stardust: 1 }, alt: { butterfly: 'fairyflower' } },
  { id: 'bubbles', gives: 'bubbles', brews: 2, need: { shell: 2, cone: 1, stardust: 1 }, alt: { cone: 'wildberry' } },
  { id: 'light', gives: 'light', brews: 2, need: { marmalade: 2, coral: 1, stardust: 1 }, alt: { coral: 'seaberry' } },
  { id: 'cloud', gives: 'cloud', brews: 2, need: { cloudlet: 2, lollipop: 1, stardust: 1 }, alt: { lollipop: 'sugarflower' } },
  // the strong recipes (PLAY-41, the customer's word of 2026-12-01): two common finds of a world, one rare and its special
  // find make three of its potion (the fairies' - the rainbow); after the plain ones, so the cat calls to a plain one first
  { id: 'rainbow3', gives: 'rainbow', makes: 3, need: { acorn: 2, feather: 1, clover: 1 } },
  { id: 'firefly3', gives: 'firefly', makes: 3, need: { cone: 2, berry: 1, fernflower: 1 } },
  { id: 'bubbles3', gives: 'bubbles', makes: 3, need: { shell: 2, coral: 1, pearl: 1 } },
  { id: 'light3', gives: 'light', makes: 3, need: { lollipop: 2, marmalade: 1, goldcandy: 1 } },
  { id: 'cloud3', gives: 'cloud', makes: 3, need: { cloudlet: 2, balloon: 1, kite: 1 } },
];
/** How many potions a recipe makes. */
export const makesOf = (r: Recipe): number => r.makes ?? r.brews ?? 1;
/** The kinds a recipe asks, in its order. */
export const kindsOfRecipe = (r: Recipe) => Object.keys(r.need) as CollectKind[];
