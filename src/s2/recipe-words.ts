/**
 * The finds of the cauldron's recipes as a recipe written out names them (Season 2, step 3, part A: the recipe of the
 * day, src/game/tasks/recipe.ts; LEARN-39): how many of a find - one or two, the most a recipe asks of one kind - with the
 * right ending, Ukrainian and Russian. Written out, not built: every form is checked by eye and held by a test. The star
 * dust is not counted (a recipe asks one, and it is dust): it is named without a number.
 * A step of a written recipe is "<when> — <how many of what>." (`STEP_WORDS`); on level 5 a step of two is split in two
 * steps, the second "ще один …" (`more`).
 */
import type { CollectKind } from '../game/collections';

/** `1`, `2`: the find with its number; `more`: "one more" of it (the second half of a step split). */
export interface FindForms { 1: string; 2?: string; more?: string }
export interface RecipeWords { uk: FindForms }

export const RECIPE_WORDS = {
  butterfly: { uk: { 1: 'один метелик', 2: 'два метелики', more: 'ще один метелик' } },
  acorn: { uk: { 1: 'один жолудь', 2: 'два жолуді', more: 'ще один жолудь' } },
  mushroom: { uk: { 1: 'один грибочок', 2: 'два грибочки', more: 'ще один грибочок' } },
  feather: { uk: { 1: 'одна пірʼїнка', 2: 'дві пірʼїнки', more: 'ще одна пірʼїнка' } },
  cone: { uk: { 1: 'одна шишка', 2: 'дві шишки', more: 'ще одна шишка' } },
  berry: { uk: { 1: 'одна чорниця', 2: 'дві чорниці', more: 'ще одна чорниця' } },
  shell: { uk: { 1: 'одна мушля', 2: 'дві мушлі', more: 'ще одна мушля' } },
  coral: { uk: { 1: 'один корал', 2: 'два коралі', more: 'ще один корал' } },
  lollipop: { uk: { 1: 'один льодяник', 2: 'два льодяники', more: 'ще один льодяник' } },
  marmalade: { uk: { 1: 'одна мармеладка', 2: 'дві мармеладки', more: 'ще одна мармеладка' } },
  cloudlet: { uk: { 1: 'одна хмаринка', 2: 'дві хмаринки', more: 'ще одна хмаринка' } },
  balloon: { uk: { 1: 'одна повітряна кулька', 2: 'дві повітряні кульки', more: 'ще одна повітряна кулька' } },
  treefeather: { uk: { 1: 'одна золота пірʼїнка' } },
  stardust: { uk: { 1: 'зоряний пил' } },
  clover: { uk: { 1: 'одна конюшина-четвірка' } },
  fernflower: { uk: { 1: 'один цвіт папороті' } },
  pearl: { uk: { 1: 'одна перлина' } },
  goldcandy: { uk: { 1: 'одна золота цукерка' } },
  kite: { uk: { 1: 'один повітряний змій' } },
} as const satisfies Partial<Record<CollectKind, RecipeWords>>;
export type RecipeKind = keyof typeof RECIPE_WORDS;

/** The words that begin the steps of a recipe of 2, 3 or 4 steps. */
export const STEP_WORDS: Readonly<Record<'uk', Readonly<Record<number, readonly string[]>>>> = {
  uk: { 2: ['Спочатку', 'Потім'], 3: ['Спочатку', 'Потім', 'Наприкінці'], 4: ['Спочатку', 'Потім', 'Далі', 'Наприкінці'] },
};
