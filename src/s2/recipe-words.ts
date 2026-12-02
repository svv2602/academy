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
export interface RecipeWords { uk: FindForms; ru: FindForms }

export const RECIPE_WORDS = {
  butterfly: { uk: { 1: 'один метелик', 2: 'два метелики', more: 'ще один метелик' }, ru: { 1: 'одна бабочка', 2: 'две бабочки', more: 'ещё одна бабочка' } },
  acorn: { uk: { 1: 'один жолудь', 2: 'два жолуді', more: 'ще один жолудь' }, ru: { 1: 'один жёлудь', 2: 'два жёлудя', more: 'ещё один жёлудь' } },
  mushroom: { uk: { 1: 'один грибочок', 2: 'два грибочки', more: 'ще один грибочок' }, ru: { 1: 'один грибочек', 2: 'два грибочка', more: 'ещё один грибочек' } },
  feather: { uk: { 1: 'одна пірʼїнка', 2: 'дві пірʼїнки', more: 'ще одна пірʼїнка' }, ru: { 1: 'одно пёрышко', 2: 'два пёрышка', more: 'ещё одно пёрышко' } },
  cone: { uk: { 1: 'одна шишка', 2: 'дві шишки', more: 'ще одна шишка' }, ru: { 1: 'одна шишка', 2: 'две шишки', more: 'ещё одна шишка' } },
  berry: { uk: { 1: 'одна чорниця', 2: 'дві чорниці', more: 'ще одна чорниця' }, ru: { 1: 'одна черничка', 2: 'две чернички', more: 'ещё одна черничка' } },
  shell: { uk: { 1: 'одна мушля', 2: 'дві мушлі', more: 'ще одна мушля' }, ru: { 1: 'одна ракушка', 2: 'две ракушки', more: 'ещё одна ракушка' } },
  coral: { uk: { 1: 'один корал', 2: 'два коралі', more: 'ще один корал' }, ru: { 1: 'один коралл', 2: 'два коралла', more: 'ещё один коралл' } },
  lollipop: { uk: { 1: 'один льодяник', 2: 'два льодяники', more: 'ще один льодяник' }, ru: { 1: 'один леденец', 2: 'два леденца', more: 'ещё один леденец' } },
  marmalade: { uk: { 1: 'одна мармеладка', 2: 'дві мармеладки', more: 'ще одна мармеладка' }, ru: { 1: 'одна мармеладка', 2: 'две мармеладки', more: 'ещё одна мармеладка' } },
  cloudlet: { uk: { 1: 'одна хмаринка', 2: 'дві хмаринки', more: 'ще одна хмаринка' }, ru: { 1: 'одно облачко', 2: 'два облачка', more: 'ещё одно облачко' } },
  balloon: { uk: { 1: 'одна повітряна кулька', 2: 'дві повітряні кульки', more: 'ще одна повітряна кулька' }, ru: { 1: 'один воздушный шарик', 2: 'два воздушных шарика', more: 'ещё один воздушный шарик' } },
  treefeather: { uk: { 1: 'одна золота пірʼїнка' }, ru: { 1: 'одно золотое пёрышко' } },
  stardust: { uk: { 1: 'зоряний пил' }, ru: { 1: 'звёздная пыль' } },
  clover: { uk: { 1: 'одна конюшина-четвірка' }, ru: { 1: 'один клевер-четвёрка' } },
  fernflower: { uk: { 1: 'один цвіт папороті' }, ru: { 1: 'один цветок папоротника' } },
  pearl: { uk: { 1: 'одна перлина' }, ru: { 1: 'одна жемчужина' } },
  goldcandy: { uk: { 1: 'одна золота цукерка' }, ru: { 1: 'одна золотая конфета' } },
  kite: { uk: { 1: 'один повітряний змій' }, ru: { 1: 'один воздушный змей' } },
} as const satisfies Partial<Record<CollectKind, RecipeWords>>;
export type RecipeKind = keyof typeof RECIPE_WORDS;

/** The words that begin the steps of a recipe of 2, 3 or 4 steps. */
export const STEP_WORDS: Readonly<Record<'uk' | 'ru', Readonly<Record<number, readonly string[]>>>> = {
  uk: { 2: ['Спочатку', 'Потім'], 3: ['Спочатку', 'Потім', 'Наприкінці'], 4: ['Спочатку', 'Потім', 'Далі', 'Наприкінці'] },
  ru: { 2: ['Сначала', 'Потом'], 3: ['Сначала', 'Потом', 'В конце'], 4: ['Сначала', 'Потом', 'Дальше', 'В конце'] },
};
