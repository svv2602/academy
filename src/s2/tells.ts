/**
 * The signs Pip cannot read (Season 2, step 3, part A: the task `tell`, src/game/tasks/tell.ts; LEARN-38): a sign in
 * Ukrainian, the picture it means among others, and the word of the book Pip says in English once she has shown it.
 * A list, not a template: every ending is written out and checked by eye (the lead's decision 2026-12-02). Ukrainian
 * always (В5); with the Russian game its translation is the small caption under it.
 * - `level`: the level of `read` the sign is for - 1 one word, 2 two words, 3 a sentence, 4-5 a sentence whose feature
 *   (how many, what else) tells the pictures apart;
 * - `world`: where its word is met (a request of Pip's picks the signs of his world);
 * - `key`: the words lit on rung 2 of the hint;
 * - `right`, `wrong`: the pictures - things of the book drawn as themselves; on levels 4-5 a few of them together.
 * Here with the step's own words, not in the shared code: a word may be the name of a character in a world.
 */
import type { WordId } from './types';

export interface TellDef {
  level: number; world: string;
  uk: string; ru: string; key: readonly string[];
  word: WordId; right: string; wrong: readonly string[];
}

export const TELLS = {
  tell_fish: { level: 1, world: 'sea', uk: 'Риба', ru: 'Рыба', key: ['Риба'], word: 'fish', right: '🐟', wrong: ['🦀', '🐱', '🦉'] },
  tell_crab: { level: 1, world: 'sea', uk: 'Краб', ru: 'Краб', key: ['Краб'], word: 'crab', right: '🦀', wrong: ['🐟', '🐸', '🐝'] },
  tell_shell: { level: 1, world: 'sea', uk: 'Мушля', ru: 'Ракушка', key: ['Мушля'], word: 'shell', right: '🐚', wrong: ['🐟', '⛵', '🦀'] },
  tell_boat: { level: 1, world: 'sea', uk: 'Кораблик', ru: 'Кораблик', key: ['Кораблик'], word: 'boat', right: '⛵', wrong: ['🐚', '🐟', '☀️'] },
  tell_cake: { level: 1, world: 'sweet', uk: 'Торт', ru: 'Торт', key: ['Торт'], word: 'cake', right: '🎂', wrong: ['🍪', '🍦', '🍎'] },
  tell_apple: { level: 1, world: 'sweet', uk: 'Яблуко', ru: 'Яблоко', key: ['Яблуко'], word: 'apple', right: '🍎', wrong: ['🎂', '🍪', '🍬'] },
  tell_star: { level: 1, world: 'sky', uk: 'Зірка', ru: 'Звезда', key: ['Зірка'], word: 'star', right: '⭐', wrong: ['☀️', '🌸', '🎈'] },
  tell_cloud: { level: 1, world: 'sky', uk: 'Хмаринка', ru: 'Облачко', key: ['Хмаринка'], word: 'cloud', right: '☁️', wrong: ['☀️', '🌈', '⭐'] },
  tell_cat: { level: 1, world: 'hub', uk: 'Кіт', ru: 'Кот', key: ['Кіт'], word: 'cat', right: '🐱', wrong: ['🦊', '🐰', '🐦'] },
  tell_owl: { level: 1, world: 'forest', uk: 'Сова', ru: 'Сова', key: ['Сова'], word: 'owl', right: '🦉', wrong: ['🐦', '🐱', '🐸'] },
  tell_frog: { level: 1, world: 'forest', uk: 'Жабка', ru: 'Лягушка', key: ['Жабка'], word: 'frog', right: '🐸', wrong: ['🐟', '🐰', '🐝'] },
  tell_sun: { level: 1, world: 'sea', uk: 'Сонце', ru: 'Солнце', key: ['Сонце'], word: 'sun', right: '☀️', wrong: ['☁️', '⭐', '🌈'] },
  tell_ice_cream: { level: 2, world: 'sweet', uk: 'Смачне морозиво', ru: 'Вкусное мороженое', key: ['морозиво'], word: 'ice_cream', right: '🍦', wrong: ['🎂', '🍪', '🍬'] },
  tell_biscuit: { level: 2, world: 'sweet', uk: 'Солодке печиво', ru: 'Сладкое печенье', key: ['печиво'], word: 'biscuit', right: '🍪', wrong: ['🎂', '🍦', '🍎'] },
  tell_rainbow: { level: 2, world: 'sky', uk: 'Яскрава веселка', ru: 'Яркая радуга', key: ['веселка'], word: 'rainbow', right: '🌈', wrong: ['☁️', '☀️', '⭐'] },
  tell_balloon: { level: 2, world: 'sky', uk: 'Повітряна кулька', ru: 'Воздушный шарик', key: ['кулька'], word: 'balloon', right: '🎈', wrong: ['⭐', '☁️', '🍬'] },
  tell_sheep: { level: 2, world: 'sky', uk: 'Біла овечка', ru: 'Белая овечка', key: ['овечка'], word: 'sheep', right: '🐑', wrong: ['🐰', '🐱', '🐸'] },
  tell_house: { level: 2, world: 'fairy', uk: 'Маленький будиночок', ru: 'Маленький домик', key: ['будиночок'], word: 'house', right: '🏠', wrong: ['🌳', '🍄', '⛵'] },
  tell_tree: { level: 2, world: 'hub', uk: 'Велике дерево', ru: 'Большое дерево', key: ['дерево'], word: 'tree', right: '🌳', wrong: ['🍄', '🌸', '🏠'] },
  tell_fox: { level: 2, world: 'forest', uk: 'Руда лисичка', ru: 'Рыжая лисичка', key: ['лисичка'], word: 'fox', right: '🦊', wrong: ['🐰', '🐱', '🦉'] },
  tell_crab_lives: { level: 3, world: 'sea', uk: 'Тут живе краб', ru: 'Здесь живёт краб', key: ['живе', 'краб'], word: 'crab', right: '🦀', wrong: ['🐟', '🐚', '🐸'] },
  tell_fish_swims: { level: 3, world: 'sea', uk: 'У морі пливе рибка', ru: 'В море плывёт рыбка', key: ['пливе', 'рибка'], word: 'fish', right: '🐟', wrong: ['🦀', '🐸', '🐝'] },
  tell_boat_sails: { level: 3, world: 'sea', uk: 'Кораблик пливе по морю', ru: 'Кораблик плывёт по морю', key: ['Кораблик', 'морю'], word: 'boat', right: '⛵', wrong: ['🐟', '🐚', '☁️'] },
  tell_sun_shines: { level: 3, world: 'sky', uk: 'На небі сяє сонце', ru: 'На небе светит солнце', key: ['сяє', 'сонце'], word: 'sun', right: '☀️', wrong: ['☁️', '🌈', '⭐'] },
  tell_bee_flower: { level: 3, world: 'fairy', uk: 'Бджілка летить до квітки', ru: 'Пчёлка летит к цветку', key: ['Бджілка', 'квітки'], word: 'bee', right: '🐝🌸', wrong: ['🦋🌸', '🐝🌳', '🐦🌸'] },
  tell_sheep_cloud: { level: 3, world: 'sky', uk: 'Овечка спить на хмаринці', ru: 'Овечка спит на облачке', key: ['Овечка', 'хмаринці'], word: 'sheep', right: '🐑☁️', wrong: ['🐑🌳', '🐰☁️', '🐱☁️'] },
  tell_two_fish: { level: 4, world: 'sea', uk: 'Дві рибки і один краб', ru: 'Две рыбки и один краб', key: ['Дві', 'рибки', 'один', 'краб'], word: 'fish', right: '🐟🐟🦀', wrong: ['🐟🦀🦀', '🐟🐟🐟', '🦀🦀'] },
  tell_three_stars: { level: 4, world: 'sky', uk: 'Три зірки над будиночком', ru: 'Три звезды над домиком', key: ['Три', 'зірки', 'будиночком'], word: 'star', right: '⭐⭐⭐🏠', wrong: ['⭐⭐🏠', '⭐⭐⭐🌳', '⭐🏠'] },
  tell_balloons_cake: { level: 4, world: 'sweet', uk: 'Дві кульки і торт', ru: 'Два шарика и торт', key: ['Дві', 'кульки', 'торт'], word: 'balloon', right: '🎈🎈🎂', wrong: ['🎈🎂🎂', '🎈🎈🍪', '🎈🎂'] },
  tell_rainbow_cloud: { level: 4, world: 'sky', uk: 'Одна хмаринка і веселка', ru: 'Одно облачко и радуга', key: ['Одна', 'хмаринка', 'веселка'], word: 'rainbow', right: '☁️🌈', wrong: ['☁️☁️🌈', '☁️☀️', '🌈🌈'] },
  tell_four_shells: { level: 5, world: 'sea', uk: 'Чотири мушлі, а краба немає', ru: 'Четыре ракушки, а краба нет', key: ['Чотири', 'мушлі', 'немає'], word: 'shell', right: '🐚🐚🐚🐚', wrong: ['🐚🐚🐚🦀', '🐚🐚🐚', '🦀🦀🦀🦀'] },
  tell_more_apples: { level: 5, world: 'sweet', uk: 'Яблук більше, ніж печива', ru: 'Яблок больше, чем печенья', key: ['Яблук', 'більше', 'печива'], word: 'apple', right: '🍎🍎🍎🍪', wrong: ['🍎🍪🍪🍪', '🍎🍎🍪🍪', '🍪🍪'] },
  tell_sun_hid: { level: 5, world: 'sky', uk: 'Сонце сховалося за хмаринку', ru: 'Солнце спряталось за облачко', key: ['сховалося', 'хмаринку'], word: 'sun', right: '⛅', wrong: ['☀️', '☁️', '🌈'] },
} as const satisfies Record<string, TellDef>;
export type TellId = keyof typeof TELLS;
export const TELL_IDS = Object.keys(TELLS) as TellId[];
