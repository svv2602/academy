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
  // the recorded h2_note and h3_show - a text made for the day (a scroll) has no clip of its own to read it
  q_tell: 'Піп не вміє читати українською. Прочитай і покажи йому картинку!',
  q_signpost: 'Прочитай вказівники. Яка доріжка веде туди, куди треба?',
  cat_boost: 'Хочеш швидше? Тримай блискавку!',
  // the catch-up with the cat (src/worlds/fairy/cat-race-play.ts): five lines of the cat, the button and the card's answer
  cat_race_ask: 'Пограємо в доганялки? Тікай, а я за тобою!',
  cat_race_go: 'Три-чотири! Біжи!',
  cat_race_catch: 'Тиць! Упіймав!',
  cat_race_far: 'Ой, яка ти швидка!',
  cat_race_end: 'Уф, не наздожену! Ти найшвидша!',
  cat_race_record: 'Новий рекорд! Я тебе майже не впіймав!',
  cat_race_button: '🧶 Доганялки',
  cat_race_yes: 'Тікаю!',
  // the questions of the English kinds of step 3 in the bubble: never said - the voice of English asks them (`ScreenAsk`)
  q_en_give: 'Дай Піпу те, що він просить',
  q_en_letter: 'Яка перша літера?',
  q_en_word_read: 'Прочитай слово і знайди картинку',
  q_en_word_which: 'Яке слово до картинки?',
  q_en_word_build: 'Склади слово з літер',
  q_en_talk: 'Що відповісти?',
} satisfies Record<string, string>;

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.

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
  q_tell: 'warm', q_signpost: 'warm', cat_boost: 'joy',
  cat_race_ask: 'joy', cat_race_go: 'joy', cat_race_catch: 'joy', cat_race_far: 'joy', cat_race_end: 'joy', cat_race_record: 'joy',
} as const satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

export const strings = { id: 's2-tasks', table: { uk }, spoken } satisfies PartStrings;

declare module '../ui/strings' {
  interface WorldTables { 's2-tasks': typeof strings }
}
