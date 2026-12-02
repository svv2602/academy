/**
 * The texts of the new kinds of tasks (en_tap, en_count, note; their questions and hints) - Season 2, step 2, parts D1
 * and D2 (idea/proposal/season2-step2-plan-2026-11-27); the questions of the kinds of reading of step 3, part A (tell,
 * recipe, signpost, the scrolls of the day; docs/18-season-2-step3.md).
 * Empty until that part writes them; src/main.ts adds them to the shared table (`addStrings`).
 *
 * Only `import type` and `declare module` here, like a world's strings.ts (tools/sync_phrases.mjs loads those in Node).
 * Its keys name its kinds (`t_en_tap`, `h1_note`, ...): a key the shared strings or another table already have is an error (`addStrings`).
 * Every line has both texts, Ukrainian and Russian (R31): `ru` has exactly the keys of `uk`.
 */
import type { PartStrings, VoiceStyle } from '../ui/strings';

const uk = {
  // the question of "listen and touch" (en_tap) in the bubble: never said - the English voice asks it (`ScreenAsk`)
  q_en_tap: 'Послухай і знайди картинку',
  // the note (part D2): its question and rung 2 of its hint, said by the cat once recorded (the set (а) of Pip's voice,
  // 2026-11-27); rung 3 - the cat reads the note (its text as src/s2/strings-book.ts NOTE_TEXTS has it, held by a test)
  q_note: 'Прочитай записку Піпа',
  h2_note: 'Прочитай ще раз, повільно. Дивись на ці слова.',
  h3_note_1: 'Привіт! Я Піп. Я загубив карту.',
  h3_note_2: 'Шукай під грибом біля будиночка.',
  h3_note_3: 'Тут живуть рибки. Порахуй рожеві камінчики на березі!',
  h3_note_4: 'Скарб там, де вода. Шукай біля ставка, під кущиком.',
  h3_note_5: 'Ліс великий. Іди туди, де червоні грибочки.',
  h3_note_6: 'Я біжу і дзюркочу, а спати не хочу. Хто я?',
  h3_note_7: 'Сова не любить шуму. Підійди тихенько і подивися вгору.',
  h3_note_8: 'Білочка сховала горішки. Три — під кущем, один — на пеньку. Скільки всього?',
  // step 3, part A (docs/18-season-2-step3.md): the cat asks the new kinds of reading; rungs 2 and 3 of their hints are
  // the recorded h2_note and h3_show - a text made for the day (a scroll, a recipe) has no clip of its own to read it
  q_tell: 'Піп не вміє читати українською. Прочитай і покажи йому картинку!',
  q_recipe: 'Рецепт дня! Прочитай його і поклади все по черзі.',
  q_signpost: 'Прочитай вказівники. Яка доріжка веде туди, куди треба?',
  q_scroll: 'Прочитай сувій. Де шукати?',
  cat_scroll_first: 'Дивись, сувій! Нові сувої зʼявляються щодня.',
  // the short adventure of a golden star with English off (src/game/star-trail.ts, PLAY-34): the cat names the place of
  // Pip's gift in the valley, by its form of src/worlds/fairy/read-places.ts; the other worlds' - in their strings.ts
  fairy_trail_pond: 'Подивись біля ставка!',
  fairy_trail_house: 'Подивись біля будиночка!',
  fairy_trail_flowers: 'Подивись біля квітів!',
  // the questions of the English kinds of step 3 in the bubble: never said - the voice of English asks them (`ScreenAsk`)
  q_en_give: 'Дай Піпу те, що він просить',
  q_en_letter: 'Яка перша літера?',
  q_en_word_read: 'Прочитай слово і знайди картинку',
  q_en_word_which: 'Яке слово до картинки?',
  q_en_word_build: 'Склади слово з літер',
  q_en_talk: 'Що відповісти?',
  // the button of the recipe of the day on the card of the cauldron (LEARN-39): a caption, never said
  cauldron_recipe_day: 'Рецепт дня',
  // the action button by a scroll of the day (PLAY-42): a caption, never said
  scroll_open: 'Сувій',
} satisfies Record<string, string>;

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.
const ru: Record<keyof typeof uk, string> = {
  q_en_tap: 'Послушай и найди картинку',
  q_note: 'Прочитай записку Пипа',
  h2_note: 'Прочитай ещё раз, медленно. Смотри на эти слова.',
  h3_note_1: 'Привет! Я Пип. Я потерял карту.',
  h3_note_2: 'Ищи под грибом у домика.',
  h3_note_3: 'Тут живут рыбки. Посчитай розовые камешки на берегу!',
  h3_note_4: 'Клад там, где вода. Ищи у пруда, под кустиком.',
  h3_note_5: 'Лес большой. Иди туда, где красные грибочки.',
  h3_note_6: 'Я бегу и журчу, а спать не хочу. Кто я?',
  h3_note_7: 'Сова не любит шума. Подойди тихонько и посмотри вверх.',
  h3_note_8: 'Белочка спрятала орешки. Три — под кустом, один — на пеньке. Сколько всего?',
  q_tell: 'Пип не умеет читать по-украински. Прочитай и покажи ему картинку!',
  q_recipe: 'Рецепт дня! Прочитай его и положи всё по очереди.',
  q_signpost: 'Прочитай указатели. Какая дорожка ведёт туда, куда нужно?',
  q_scroll: 'Прочитай свиток. Где искать?',
  cat_scroll_first: 'Смотри, свиток! Новые свитки появляются каждый день.',
  fairy_trail_pond: 'Посмотри у пруда!',
  fairy_trail_house: 'Посмотри у домика!',
  fairy_trail_flowers: 'Посмотри у цветов!',
  q_en_give: 'Дай Пипу то, что он просит',
  q_en_letter: 'Какая первая буква?',
  q_en_word_read: 'Прочитай слово и найди картинку',
  q_en_word_which: 'Какое слово к картинке?',
  q_en_word_build: 'Составь слово из букв',
  q_en_talk: 'Что ответить?',
  cauldron_recipe_day: 'Рецепт дня',
  scroll_open: 'Свиток',
};

const spoken = {
  q_note: 'warm', h2_note: 'warm',
  h3_note_1: 'warm',
  h3_note_2: 'warm',
  h3_note_3: 'warm',
  h3_note_4: 'warm',
  h3_note_5: 'warm',
  h3_note_6: 'warm',
  h3_note_7: 'warm',
  h3_note_8: 'warm',
  q_tell: 'warm', q_recipe: 'warm', q_signpost: 'warm', q_scroll: 'warm', cat_scroll_first: 'joy',
  fairy_trail_pond: 'warm', fairy_trail_house: 'warm', fairy_trail_flowers: 'warm',
} as const satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

export const strings = { id: 's2-tasks', table: { uk, ru }, spoken } satisfies PartStrings;

declare module '../ui/strings' {
  interface WorldTables { 's2-tasks': typeof strings }
}
