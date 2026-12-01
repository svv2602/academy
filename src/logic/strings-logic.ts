/**
 * The texts of the logic tasks of the pack (LEARN-33): the questions (`lq_*`) and the first two rungs of the hints
 * (`lh1_*` the way, `lh2_*` the solution together); the third rung is the shared `h3_show`. They come with the pack
 * (src/logic/index.ts) and join the shared table when the pack does (src/game/pack.ts `joinPack`).
 *
 * She reads them herself: the cat says one of three lines of the pack in their place (`READ`), the text is in the bubble.
 *
 * No key begins with `t_`: the rule `t_*` of src/worlds/fairy/voices.ts would have a spoken line recorded in the voices
 * of the characters too, and the pack's lines are said in the cat's voice alone (the customer's word of 2026-12-01).
 *
 * Only `import type` here, like a world's strings.ts (tools/sync_phrases.mjs loads this file in Node). Every line has
 * both texts, Ukrainian and Russian: `ru` has exactly the keys of `uk`.
 *
 * The three lines of `spoken` are the pack's voice: tools/sync_phrases.mjs finds this module by the words
 * `satisfies PackStrings` (tools/parts.mjs) and lists them with the id of the pack, tools/gen_voice.py records them into
 * the pack's own folder, worlds-data/logic/voice/logic/, and writes ./clips.json. A line listed must have its clip (npm test).
 */
import type { VoiceStyle } from '../ui/strings';
import type { PackStrings } from '../game/pack';

const uk = {
  // what the cat says aloud (`READ` below): the task and its hints are read off the bubble
  lq_read: 'Прочитай та виконай завдання.',
  lh_read: 'Ось підказка. Прочитай її.',
  lh_watch: 'Дивись, я покажу.',
  lq_row_gap: 'Чого бракує в ряду?',
  lq_row_err: 'У ряду є помилка. Знайди її!',
  lq_fig_tri: 'Скільки всього трикутників на малюнку?',
  lq_fig_sq: 'Скільки всього квадратів на малюнку?',
  lq_fig_rect: 'Скільки всього прямокутників на малюнку?',
  lq_matrix: 'Яка картинка має стояти в порожній клітинці?',
  lq_latin: 'Заповни квадрат. У кожному рядку і стовпчику картинки не повторюються.',
  lq_sticks_take: 'Забери палички так, щоб квадратів залишилось стільки, скільки показано.',
  lq_sticks_add: 'Додай палички так, щоб квадратів стало стільки, скільки показано.',
  lq_sticks_move: 'Переклади палички так, щоб квадратів стало стільки, скільки показано.',
  lq_sticks_eq: 'Переклади одну паличку, щоб рівність стала правильною.',
  lh1_seq: 'Подивись, на скільки змінюється число від сусіда до сусіда.',
  lh2_seq: 'Порахуймо разом кроки між числами.',
  lh1_fig: 'Спочатку порахуй маленькі фігури. Потім пошукай ті, що складені з кількох.',
  lh1_matrix: 'Подивись, що змінюється в рядку, а що — у стовпчику.',
  lh2_matrix: 'Дивись на цей рядок і на цей стовпчик. Якої картинки тут бракує?',
  lh1_latin: 'Знайди рядок або стовпчик, де бракує лише однієї картинки.',
  lh2_latin: 'Дивись: ці картинки в рядку й у стовпчику вже є. Яка залишилась?',
  lh1_sticks_sq: 'Порахуй, скільки квадратів зараз і скільки має стати.',
  lh2_sticks_sq: 'Рахуймо квадрати разом. А ось такі квадрати мають вийти.',
  lh1_sticks_eq: 'Перевір рівність. Що можна змінити однією паличкою: цифру чи знак?',
  lh2_sticks_eq: 'Дивись: ось що тут можна переробити.',
} satisfies Record<string, string>;

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.
const ru: Record<keyof typeof uk, string> = {
  lq_read: 'Прочитай и выполни задание.',
  lh_read: 'Вот подсказка. Прочитай её.',
  lh_watch: 'Смотри, я покажу.',
  lq_row_gap: 'Чего не хватает в ряду?',
  lq_row_err: 'В ряду есть ошибка. Найди её!',
  lq_fig_tri: 'Сколько всего треугольников на рисунке?',
  lq_fig_sq: 'Сколько всего квадратов на рисунке?',
  lq_fig_rect: 'Сколько всего прямоугольников на рисунке?',
  lq_matrix: 'Какая картинка должна стоять в пустой клетке?',
  lq_latin: 'Заполни квадрат. В каждой строке и в каждом столбце картинки не повторяются.',
  lq_sticks_take: 'Убери палочки так, чтобы квадратов осталось столько, сколько показано.',
  lq_sticks_add: 'Добавь палочки так, чтобы квадратов стало столько, сколько показано.',
  lq_sticks_move: 'Переложи палочки так, чтобы квадратов стало столько, сколько показано.',
  lq_sticks_eq: 'Переложи одну палочку, чтобы равенство стало верным.',
  lh1_seq: 'Посмотри, на сколько меняется число от соседа к соседу.',
  lh2_seq: 'Посчитаем вместе шаги между числами.',
  lh1_fig: 'Сначала посчитай маленькие фигуры. Потом поищи те, что сложены из нескольких.',
  lh1_matrix: 'Посмотри, что меняется в строке, а что — в столбце.',
  lh2_matrix: 'Смотри на эту строку и на этот столбец. Какой картинки здесь не хватает?',
  lh1_latin: 'Найди строку или столбец, где не хватает только одной картинки.',
  lh2_latin: 'Смотри: эти картинки в строке и в столбце уже есть. Какая осталась?',
  lh1_sticks_sq: 'Посчитай, сколько квадратов сейчас и сколько должно стать.',
  lh2_sticks_sq: 'Считаем квадраты вместе. А вот такие квадраты должны получиться.',
  lh1_sticks_eq: 'Проверь равенство. Что можно изменить одной палочкой: цифру или знак?',
  lh2_sticks_eq: 'Смотри: вот что здесь можно переделать.',
};

// (all three calmly: recorded warmly, «Прочитай…» began unclearly and «Ось підказка…» had long pauses between its
// words - the customer's ear, 2026-12-01; the calm «Дивись, я покажу» was the one accepted)
const spoken = { lq_read: 'calm', lh_read: 'calm', lh_watch: 'calm' } satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

/**
 * The lines she reads herself (the customer's word of 2026-12-01: «может реплики свести к минимуму, например
 * "прочитай та виконай завдання:"»): the bubble shows the line, and the cat says in its place the line it stands under
 * here - one for every question, one for every way (rung 1), one for every solution shown together (rung 2). So the
 * pack has three lines to record whatever its kinds ask, and a text here changes with no new recording. The lines of
 * the kinds that the core already has a clip for (`t_pattern`, `h_pattern`, `h_count`, `h3_show`...) are said as they are.
 */
export const READ = {
  lq_read: ['lq_row_gap', 'lq_row_err', 'lq_fig_tri', 'lq_fig_sq', 'lq_fig_rect', 'lq_matrix', 'lq_latin', 'lq_sticks_take', 'lq_sticks_add', 'lq_sticks_move', 'lq_sticks_eq'],
  lh_read: ['lh1_seq', 'lh1_fig', 'lh1_matrix', 'lh1_latin', 'lh1_sticks_sq', 'lh1_sticks_eq'],
  lh_watch: ['lh2_seq', 'lh2_matrix', 'lh2_latin', 'lh2_sticks_sq', 'lh2_sticks_eq'],
} satisfies Partial<Record<keyof typeof uk, readonly (keyof typeof uk)[]>>;

export const strings = { id: 'logic', table: { uk, ru }, spoken } satisfies PackStrings;
