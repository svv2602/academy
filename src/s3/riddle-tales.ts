/**
 * The funny word problems (Season 3, line A, «Смішні задачки»): their stories, as data, and the pure functions that make
 * a story of numbers. Our own texts - the genre is shared (an absurd story with a real question, at times a number too
 * many or a catch), no story of somebody else's. The heroes are the residents of our worlds. The first stories are the
 * lead's (2026-12-06, tales-first-30 of the plan); the lead rewrites the rest in this form.
 *
 * A story is a template: `{a}` - a number of the generator, written in digits and never at the start of a sentence;
 * `{a:word}` - the number with a word of NOUNS in the form the number asks for (1 / 2-4 / 5 and more: 1 баранчик,
 * 3 баранчики, 7 баранчиків); an adjective or a verb that goes with the number is a part of that form. `range` - the
 * numbers each letter may take, `when` - what must hold between them, `answer` - the sum of letters (+ and − only);
 * `extra` - the letter of the number too many (it is no part of the answer). A catch (`trick`) is a fixed text: its
 * answer is a number given, or one that never changes, and `naive` - the answer of the one who only adds or takes
 * away - is always among the choices. Every number of a story, the answer and what is reached on the way, is 20 at most.
 *
 * They live here, not in src/game: a story names the characters of the worlds, and the shared code names none
 * (src/game/shared-code.test.ts). LEARN-41 (docs/19-season-3.md). Levels (the skill "Задачі", src/game/skills.ts `problems`): 1 - one action within 10; 2 - one action within 20;
 * 3 - one action and a number too many; 4 - two actions; 5 - two actions and a number too many, or a catch.
 * No module of the voice is imported here: the tests of the panel would bring the English voice along (2026-12-02).
 *
 * A story the customer strikes out: delete its entry, then write the table of the worst tasks anew -
 * `WORST_WRITE=1 npx vitest run src/game/tasks/worst.test.ts` (the walkthrough plays the worst of each level by its seed).
 * Nothing else names a story: the walkthrough's catch is the first catch of the list.
 */

/** The letters a template may use for its numbers. */
export type Slot = 'a' | 'b' | 'c' | 'd';
/** The three forms of a word by the number: 1 (21, 31…), 2–4 (22–24…), 5 and more (and 11–14). */
export type Forms = readonly [one: string, few: string, many: string];
/** A word that stands by a number, in both languages, and the picture of one such thing (rung 2 of the hint). */
export interface Noun { uk: Forms; emoji: string }

export interface TaleTemplate {
  id: string; level: number; kind: 'one' | 'two' | 'extra';
  uk: string;
  range: Partial<Record<Slot, readonly [number, number]>>;
  when?: readonly string[];
  answer: string;
  extra?: Slot;
  /** The picture of one thing of each number (rung 2 of the hint draws the numbers as groups of them). */
  emoji?: Partial<Record<Slot, string>>;
}
/** A fixed story: no numbers to draw; a catch (`trick`) has the answer of the one who only adds or takes away (`naive`). */
export interface TaleFixed { id: string; level: number; kind: 'one' | 'trick'; uk: string; answer: number; naive?: number }
export type Tale = TaleTemplate | TaleFixed;
/** Whether a story is fixed: its answer is a number, not a sum of letters. */
export const isFixedTale = (t: Tale): t is TaleFixed => typeof t.answer === 'number';

/** The largest number a story may hold, given or reached on the way: 20, the numbers of the first class (LEARN-41). */
export const TALE_MAX = 20;

/**
 * The words of the stories that change with their number. The lead's stories (2026-12-06) do without: each number's
 * range keeps one form («{a} мішків», a from 5), or the word stands before the verb («баранчиків здуло: {a}»).
 */
export const NOUNS: Readonly<Record<string, Noun>> = {
  // the words of the residents' own stories (./resident-tales.ts, 2026-12-11): the forms of the accusative - «знайшов 2 гриби»
  метелик: { uk: ['метелик', 'метелики', 'метеликів'], emoji: '🦋' },
  смужка: { uk: ['смужку', 'смужки', 'смужок'], emoji: '🌈' },
  квітка: { uk: ['квітку', 'квітки', 'квіток'], emoji: '🌸' },
  загадка: { uk: ['загадку', 'загадки', 'загадок'], emoji: '❓' },
  стрічка: { uk: ['стрічку', 'стрічки', 'стрічок'], emoji: '🎀' },
  ягода: { uk: ['ягоду', 'ягоди', 'ягід'], emoji: '🫐' },
  гриб: { uk: ['гриб', 'гриби', 'грибів'], emoji: '🍄' },
  запрошення: { uk: ['запрошення', 'запрошення', 'запрошень'], emoji: '💌' },
  шишка: { uk: ['шишку', 'шишки', 'шишок'], emoji: '🌲' },
  зірочка: { uk: ['зірочку', 'зірочки', 'зірочок'], emoji: '⭐' },
  уламок: { uk: ['уламок', 'уламки', 'уламків'], emoji: '💎' },
  чашка: { uk: ['чашку', 'чашки', 'чашок'], emoji: '☕' },
  тістечко: { uk: ['тістечко', 'тістечка', 'тістечок'], emoji: '🧁' },
  кошик: { uk: ['кошик', 'кошики', 'кошиків'], emoji: '🧺' },
  книжка: { uk: ['книжку', 'книжки', 'книжок'], emoji: '📚' },
  ліхтарик: { uk: ['ліхтарик', 'ліхтарики', 'ліхтариків'], emoji: '🏮' },
  горішок: { uk: ['горішок', 'горішки', 'горішків'], emoji: '🌰' },
  жолудь: { uk: ['жолудь', 'жолуді', 'жолудів'], emoji: '🌰' },
  листок: { uk: ['листок', 'листки', 'листків'], emoji: '🍃' },
  слово: { uk: ['слово', 'слова', 'слів'], emoji: '💬' },
  яблуко: { uk: ['яблуко', 'яблука', 'яблук'], emoji: '🍎' },
  перлина: { uk: ['перлину', 'перлини', 'перлин'], emoji: '⚪' },
  віночок: { uk: ['віночок', 'віночки', 'віночків'], emoji: '🌿' },
  мушля: { uk: ['мушлю', 'мушлі', 'мушель'], emoji: '🐚' },
  бульбашка: { uk: ['бульбашку', 'бульбашки', 'бульбашок'], emoji: '🫧' },
  крок: { uk: ['крок', 'кроки', 'кроків'], emoji: '👣' },
  бочка: { uk: ['бочку', 'бочки', 'бочок'], emoji: '🛢️' },
  камінець: { uk: ['камінець', 'камінці', 'камінців'], emoji: '🪨' },
  пиріжок: { uk: ['пиріжок', 'пиріжки', 'пиріжків'], emoji: '🥟' },
  тарілка: { uk: ['тарілку', 'тарілки', 'тарілок'], emoji: '🍲' },
  водорість: { uk: ['водорість', 'водорості', 'водоростей'], emoji: '🌿' },
  печера: { uk: ['печеру', 'печери', 'печер'], emoji: '🕳️' },
  торт: { uk: ['торт', 'торти', 'тортів'], emoji: '🎂' },
  кекс: { uk: ['кекс', 'кекси', 'кексів'], emoji: '🧁' },
  віконце: { uk: ['віконце', 'віконця', 'віконець'], emoji: '🪟' },
  ґудзик: { uk: ['ґудзик', 'ґудзики', 'ґудзиків'], emoji: '🔘' },
  планка: { uk: ['планку', 'планки', 'планок'], emoji: '🍪' },
  цукерка: { uk: ['цукерку', 'цукерки', 'цукерок'], emoji: '🍬' },
  гирька: { uk: ['гирьку', 'гирьки', 'гирьок'], emoji: '🏋️' },
  плитка: { uk: ['плитку', 'плитки', 'плиток'], emoji: '🍫' },
  мішок: { uk: ['мішок', 'мішки', 'мішків'], emoji: '📦' },
  льодяник: { uk: ['льодяник', 'льодяники', 'льодяників'], emoji: '🍭' },
  прапорець: { uk: ['прапорець', 'прапорці', 'прапорців'], emoji: '🚩' },
  хмаринка: { uk: ['хмаринку', 'хмаринки', 'хмаринок'], emoji: '☁️' },
  драконя: { uk: ['драконя', 'драконята', 'драконят'], emoji: '🐉' },
  груша: { uk: ['грушу', 'груші', 'груш'], emoji: '🍐' },
  сходинка: { uk: ['сходинку', 'сходинки', 'сходинок'], emoji: '🪜' },
  зоря: { uk: ['зорю', 'зорі', 'зір'], emoji: '✨' },
  шестірня: { uk: ['шестірню', 'шестірні', 'шестірень'], emoji: '⚙️' },
  острівець: { uk: ['острівець', 'острівці', 'острівців'], emoji: '🏝️' },
  лист: { uk: ['лист', 'листи', 'листів'], emoji: '✉️' },
  посилка: { uk: ['посилку', 'посилки', 'посилок'], emoji: '📦' },
  // «Заповідник» (world 6, docs/worlds/world-6-lines.md; texts accepted «тексты принимаю» 2026-12-11)
  запис: { uk: ['запис', 'записи', 'записів'], emoji: '📝' },
  морквина: { uk: ['морквину', 'морквини', 'морквин'], emoji: '🥕' },
  бинт: { uk: ['бинт', 'бинти', 'бинтів'], emoji: '🩹' },
  вітамінка: { uk: ['вітамінку', 'вітамінки', 'вітамінок'], emoji: '💊' },
  нора: { uk: ['нору', 'нори', 'нір'], emoji: '🕳️' },
  зернятко: { uk: ['зернятко', 'зернятка', 'зерняток'], emoji: '🌾' },
  вхід: { uk: ['вхід', 'входи', 'входів'], emoji: '🚪' },
  фінік: { uk: ['фінік', 'фініки', 'фініків'], emoji: '🌴' },
  рибка: { uk: ['рибку', 'рибки', 'рибок'], emoji: '🐟' },
  коло: { uk: ['коло', 'кола', 'кіл'], emoji: '⭕' },
  раз: { uk: ['раз', 'рази', 'разів'], emoji: '🔁' },
  день: { uk: ['день', 'дні', 'днів'], emoji: '📅' },
  хвилина: { uk: ['хвилину', 'хвилини', 'хвилин'], emoji: '⏱️' },
  година: { uk: ['годину', 'години', 'годин'], emoji: '🕐' },
};

export const TALES: readonly Tale[] = [
  // ---------- уровень 1: одно действие, до 10 ----------
  { id: 'pastila_cakes', level: 1, kind: 'one', emoji: { a: '🧁', b: '🧁' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Фея Пастила спекла для гостей {a} тістечок. Гості ще не прийшли, а тістечок лишилося {b}. Скільки тістечок «перевірив» ведмедик Желейка?' },
  { id: 'king_hats', level: 1, kind: 'one', emoji: { a: '🎩', b: '🎩' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'У грибного короля було {a} капелюхів. Гусінь з\'їла {b}: думала, що це гриби. У скількох капелюхах король ще може ходити на бал?' },
  { id: 'imbir_buttons', level: 1, kind: 'one', emoji: { a: '🔘', b: '🔘' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Пряниковий чоловічок Імбир мав {a} ґудзиків із глазурі. Поки він спав, хтось злизав {b}. Ведмедик Желейка каже, що це не він. Скільки ґудзиків лишилось?' },
  { id: 'pushok_clouds', level: 1, kind: 'one', emoji: { a: '☁️', b: '☁️' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Хмарний баранчик Пушок з\'їв {a} хмаринок і став таким круглим, що назад із нього випурхнуло {b}. Скільки хмаринок лишилось у баранчику?' },
  { id: 'rusalka_combs', level: 1, kind: 'one', emoji: { a: '🐚', b: '🐚' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Русалка Хвиля мала {a} гребінців із мушель. Дракончик Бульк поцупив {b} і сховав. Де — він не пам\'ятає. Скільки гребінців лишилось у русалки?' },
  { id: 'lazur_pillows', level: 1, kind: 'one', emoji: { a: '☁️', b: '☁️' }, answer: 'a + b', range: { a: [2, 5], b: [2, 5] },
    uk: 'Хмарна фея Лазур шила подушки з хмар. Пошила {a}. А потім ще {b}, бо на перших уже спав дракон. Скільки подушок пошила фея?' },
  { id: 'iskorka_caves_1', level: 1, kind: 'one', emoji: { a: '🕳️', b: '🕳️' }, answer: 'a + b', range: { a: [2, 5], b: [2, 5] },
    uk: 'Рибка-ліхтарик Іскорка світила в печерах: у {a} темних і ще в {b} дуже темних. У скількох печерах тепер видно, хто там хропе?' },
  // без слотов (число задано перечнем слов), не подвох:
  { id: 'pip_words', level: 1, kind: 'one', answer: 6,
    uk: 'Піп вивчив 4 українські слова: «кіт», «мама», «борщ» і «ой». А кіт вивчив 2 англійські: «hello» і «cheese». Скільки нових слів вони знають разом?' },

  // ---------- уровень 2: одно действие, до 20 ----------
  { id: 'dragon_sneeze', level: 2, kind: 'one', emoji: { a: '🐑', b: '🐑' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Добрий дракон Громихало чхнув — і з хмари здуло баранчиків: {a}. Чхнув ще раз — здуло ще {b}. Скільки баранчиків тепер ловить юнга Вітерець?' },
  { id: 'kakao_sacks', level: 2, kind: 'one', emoji: { a: '📦', b: '📦' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Мельник Какао змолов {a} мішків какао і чхнув. Тепер усе какао — на ньому. Довелося змолоти ще {b}. Скільки мішків змолов мельник?' },
  { id: 'bulk_hides', level: 2, kind: 'one', emoji: { a: '⚪', b: '🔘' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Дракончик Бульк сховав у коралах {a} перлин, {b} ґудзиків і власний хвіст. Хвіст знайшовся одразу. Скільки речей Бульк ще шукає?' },
  { id: 'iskorka_caves_2', level: 2, kind: 'one', emoji: { a: '🕳️', b: '🕳️' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Рибка-ліхтарик Іскорка світила в печерах: у {a} темних і ще в {b} дуже темних. У скількох печерах тепер видно, хто там хропе?' },
  { id: 'owl_stars', level: 2, kind: 'one', emoji: { a: '⭐', b: '⭐' }, answer: 'a - b', range: { a: [11, 18], b: [3, 9] },
    uk: 'Сова Мудрена рахувала зірки. Нарахувала {a} і заснула. Уві сні забула {b}. Скільки зірок сова пам\'ятає вранці?' },
  { id: 'shustrik_nuts', level: 2, kind: 'one', emoji: { a: '🌰', b: '🌰' }, answer: 'a - b', range: { a: [11, 18], b: [3, 9] },
    uk: 'Шустрик сховав {a} горішків і одразу забув, де лежать {b} з них. Скільки горішків Шустрик ще знайде без підказки?' },
  { id: 'fox_secrets', level: 2, kind: 'one', emoji: { a: '🤫', b: '🤫' }, answer: 'a - b', range: { a: [11, 16], b: [4, 9] },
    uk: 'Лисичка мала {a} таємниць. Сороці вона розповіла {b} — по секрету. Скільки таємниць у лисички лишилось таємницями?' },
  { id: 'yasen_words', level: 2, kind: 'one', emoji: { a: '💬', b: '💬' }, answer: 'a - b', range: { a: [12, 18], b: [4, 9] },
    uk: 'Дерево Старий Ясен знало {a} слів. Поки воно згадувало одне, забуло {b}. Скільки слів дерево ще пам\'ятає?' },

  // ---------- уровень 3: одно действие и лишнее число ----------
  { id: 'cat_sleep', level: 3, kind: 'extra', emoji: { a: '🕐', b: '🕐', c: '🌭' }, answer: 'a + b', extra: 'c', range: { a: [6, 9], b: [2, 4], c: [2, 4] },
    uk: 'Кіт спав {a} годин уночі, {b} години вдень і ще з\'їв {c} сосиски. Скільки годин проспав кіт?' },
  { id: 'star_gazer', level: 3, kind: 'extra', emoji: { a: '⭐', b: '☄️', c: '🥪' }, answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Звіздар Мерехтій нарахував на небі {a} зірок, ще {b} комет і {c} бутерброди у своїй кишені. Скільки небесних світил побачив звіздар?' },
  { id: 'yunga_knots', level: 3, kind: 'extra', emoji: { a: '➰', b: '➰', c: '💦' }, answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Юнга Вітерець зав\'язав {a} вузлів на канаті й {b} — на вітрилі. Поки в\'язав, {c} рази впав у воду. Скільки вузлів зав\'язав юнга?' },
  { id: 'borovik_mushrooms', level: 3, kind: 'extra', emoji: { a: '🍄', b: '🍄', c: '🐛' }, when: ['c < a'], answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Гном Боровик розставив за зростом {a} грибів. Прийшла гусінь — і {c} з них стали нижчими. Гном розсердився й посадив ще {b}. Скільки грибів тепер у гнома?' },
  { id: 'queen_baking', level: 3, kind: 'extra', emoji: { a: '🥧', b: '🎂', c: '🧚' }, answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Королева фей спекла {a} пирогів і {b} тортів. А гостей прийшло лише {c}: решта ще зачісуються. Скільки всього випічки на столі?' },

  // ---------- уровень 4: два действия ----------
  { id: 'tyaguchka_cakes', level: 4, kind: 'two', emoji: { a: '🍪', b: '🍪', c: '🍪' }, answer: 'a + b - c', range: { a: [5, 8], b: [5, 8], c: [2, 5] },
    uk: 'Силач Тягучка підняв {a} пряників однією рукою і {b} — другою. А потім {c} з\'їв, щоб легше було тримати. Скільки пряників він тримає тепер?' },
  { id: 'tsvirinka_letters', level: 4, kind: 'two', emoji: { a: '✉️', b: '✉️', c: '✉️' }, answer: 'a - b - c', range: { a: [10, 15], b: [2, 4], c: [2, 4] },
    uk: 'Ластівка Цвірінька несла {a} листів. Вітер здув {b}, а ще {c} вона прочитала сама й так сміялася, що загубила. Скільки листів долетіло?' },
  { id: 'kleshnya_soup', level: 4, kind: 'two', emoji: { a: '🌿', b: '🐚', c: '👟' }, answer: 'a + b + c', range: { a: [5, 9], b: [2, 4], c: [2, 2] },
    uk: 'Краб Клешня варив суп. Поклав {a} водоростей, {b} мушлі і — помилково — {c} свої капці. Скільки всього речей плаває в супі?' },
  { id: 'unicorn_rainbow', level: 4, kind: 'two', emoji: { a: '🟥', b: '🟨', c: '🟦' }, answer: 'a + b + c', range: { a: [2, 4], b: [2, 4], c: [2, 4] },
    uk: 'Єдиноріг їв на сніданок веселку: {a} червоні смужки, {b} жовті й {c} сині. Скільки смужок веселки з\'їв єдиноріг?' },
  { id: 'captain_jam', level: 4, kind: 'two', emoji: { a: '🍯', b: '🍯', c: '🍯' }, answer: 'a - b - c', range: { a: [10, 14], b: [2, 4], c: [2, 5] }, when: ['a - b - c >= 2'],
    uk: 'Дідусь-капітан узяв у плавання {a} банок варення. За перший день з\'їв {b}, за другий — {c}, а решту сховав від самого себе. Скільки банок він сховав?' },
  { id: 'queen_tea', level: 4, kind: 'two', emoji: { a: '🧚', b: '🦋', c: '🦋' }, answer: 'a + b - c', range: { a: [5, 8], b: [5, 8], c: [2, 4] },
    uk: 'Королева фей запросила на чай {a} фей і {b} метеликів. У цукорниці заблукало {c}. Скільки гостей сидить за столом?' },

  // ---------- уровень 5: два действия и лишнее число ----------
  { id: 'turtle_icecream', level: 5, kind: 'extra', emoji: { a: '🍦', b: '🍦', c: '🍦', d: '📅' }, answer: 'a - b - c', extra: 'd', range: { a: [10, 14], b: [2, 4], c: [2, 4], d: [2, 4] },
    uk: 'Старий Панцир ніс із крамниці {a} стаканчиків морозива. Дорогою {b} розтануло, а {c} він з\'їв сам, щоб не розтануло. Ішов він {d} дні. Скільки стаканчиків Панцир доніс?' },
  { id: 'mudrena_books', level: 5, kind: 'extra', emoji: { a: '📚', b: '📚', c: '📚', d: '😴' }, answer: 'a - b + c', extra: 'd', range: { a: [8, 12], b: [2, 5], c: [2, 6], d: [2, 4] },
    uk: 'Сова Мудрена роздала совенятам {a} книжок. Потім забрала {b}, бо їх гризли, і додала ще {c} з малюнками. На уроці спало {d}. Скільки книжок тепер у совенят?' },
  { id: 'dragon_marshmallow', level: 5, kind: 'extra', emoji: { a: '🍡', b: '🍡', c: '🍡', d: '🐑' }, answer: 'a - b + c', extra: 'd', range: { a: [8, 12], b: [2, 5], c: [2, 6], d: [5, 9] },
    uk: 'Добрий дракон Громихало хотів підсмажити {a} зефірок. Дмухнув — і {b} полетіло за хмари. Він узяв ще {c} і дмухав уже тихенько. На це дивилося {d} баранчиків. Скільки зефірок підсмажив дракон?' },

  // ---------- подвохи: фиксированные, наивный ответ обязательно среди вариантов ----------
  { id: 'hedgehog_boots', level: 2, kind: 'trick', answer: 4, naive: 2,
    uk: 'Їжачок Колючка має чотири лапки. На дві він узув червоні чобітки. Скільки лапок у їжачка тепер?' },
  { id: 'owlets_eyes', level: 3, kind: 'trick', answer: 5, naive: 2,
    uk: 'На гілці сиділо п\'ятеро совенят. Троє заплющили очі. Скільки совенят сидить на гілці?' },
  { id: 'smugastyk_stripes', level: 3, kind: 'trick', answer: 8, naive: 5,
    uk: 'Льодяник-вартовий Смугастик має вісім смужок. Він простояв на варті три дні й жодного разу не кліпнув. Скільки смужок у Смугастика?' },
  { id: 'cat_tail', level: 3, kind: 'trick', answer: 1, naive: 5,
    uk: 'Кіт і Піп грали в хованки. Кіт сховався п\'ять разів, і Піп щоразу його знаходив: стирчав хвіст. Скільки хвостів у кота?' },
];

/** Which of the three forms the number `n` asks for, in Ukrainian and in Russian alike: 1 / 2–4 / 5 and more (11–14 too). */
export function formOf(n: number): 0 | 1 | 2 {
  const ten = n % 100, one = n % 10;
  if (ten >= 11 && ten <= 14) return 2;
  if (one === 1) return 0;
  if (one >= 2 && one <= 4) return 1;
  return 2;
}

/** The letters of a sum (`a + b - c`) with their signs, or null when it is no such sum. */
export function termsOf(sum: string): { slot: Slot; sign: 1 | -1 }[] | null {
  const m = sum.replace(/\s+/g, '').match(/^[abcd]([+-][abcd])*$/);
  if (!m) return null;
  const out: { slot: Slot; sign: 1 | -1 }[] = [{ slot: sum.replace(/\s+/g, '')[0] as Slot, sign: 1 }];
  for (const t of sum.replace(/\s+/g, '').slice(1).match(/[+-][abcd]/g) ?? []) out.push({ slot: t[1] as Slot, sign: t[0] === '-' ? -1 : 1 });
  return out;
}

/** The value of a sum of letters for `n`, and the largest and smallest number reached on the way, left to right. */
export function sumOf(sum: string, n: Partial<Record<Slot, number>>): { value: number; low: number; high: number } {
  const terms = termsOf(sum);
  if (!terms) throw new Error(`a story's sum is letters with + and − only: "${sum}"`);
  let value = 0, low = Infinity, high = -Infinity;
  for (const { slot, sign } of terms) {
    const v = n[slot];
    if (v === undefined) throw new Error(`the sum "${sum}" names "${slot}", which has no number`);
    value += sign * v;
    low = Math.min(low, value); high = Math.max(high, value);
  }
  return { value, low, high };
}

/** Whether a condition of `when` (`b < a`, `a + b <= 10`) holds for `n`. */
export function holds(cond: string, n: Partial<Record<Slot, number>>): boolean {
  const m = cond.replace(/\s+/g, '').match(/^([abcd+-]+)(<=|>=|<|>|=)([abcd+-]+|\d+)$/);
  if (!m) throw new Error(`a condition of a story is a sum, a comparison and a sum or a number: "${cond}"`);
  const left = sumOf(m[1], n).value, right = /^\d+$/.test(m[3]) ? Number(m[3]) : sumOf(m[3], n).value;
  switch (m[2]) {
    case '<': return left < right;
    case '<=': return left <= right;
    case '>': return left > right;
    case '>=': return left >= right;
    default: return left === right;
  }
}

/** The places of the numbers of a template in its text, in their order: `{a}` or `{a:word}`. */
const PLACE = /\{([abcd])(?::([^}]+))?\}/g;

/** The text of a template in `lang` with the numbers `n`: each number in digits, with its word in the form it asks for. */
export function tell(text: string, lang: 'uk', n: Partial<Record<Slot, number>>, nouns: Readonly<Record<string, Noun>> = NOUNS): string {
  return text.replace(PLACE, (_, slot: Slot, word?: string) => {
    const v = n[slot];
    if (v === undefined) throw new Error(`the story names "${slot}", which has no number`);
    if (!word) return String(v);
    const noun = nouns[word];
    if (!noun) throw new Error(`the word "${word}" is not among the words of the stories (NOUNS)`);
    return `${v} ${noun[lang][formOf(v)]}`;
  });
}

/** The numbers of a template in the order its text names them, with the word of each (if any). */
export function placesOf(text: string): { slot: Slot; word: string | null }[] {
  return [...text.matchAll(PLACE)].map((m) => ({ slot: m[1] as Slot, word: m[2] ?? null }));
}
