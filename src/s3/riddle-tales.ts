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
  зірка: { uk: ['зірку', 'зірки', 'зірок'], emoji: '⭐' },
  коліщатко: { uk: ['коліщатко', 'коліщатка', 'коліщаток'], emoji: '⚙️' },
  дощечка: { uk: ['дощечку', 'дощечки', 'дощечок'], emoji: '🍪' },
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
    uk: 'Пастила спекла {a} тістечок. Прийшов ведмедик Желейка — і лишилося {b}. Скільки тістечок він з\'їв?' },
  { id: 'king_hats', level: 1, kind: 'one', emoji: { a: '🎩', b: '🎩' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'У грибного короля було {a} капелюхів. Гусінь з\'їла {b}: думала, що це гриби. Скільки капелюхів лишилося?' },
  { id: 'imbir_buttons', level: 1, kind: 'one', emoji: { a: '🔘', b: '🔘' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Імбир мав {a} ґудзиків із глазурі. Поки він спав, хтось злизав {b}. Скільки ґудзиків лишилося?' },
  { id: 'pushok_clouds', level: 1, kind: 'one', emoji: { a: '☁️', b: '☁️' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Баранчик Пушок з\'їв {a} хмаринок. Потім чхнув — і назад вилетіло {b}. Скільки хмаринок лишилося в баранчику?' },
  { id: 'rusalka_combs', level: 1, kind: 'one', emoji: { a: '🐚', b: '🐚' }, answer: 'a - b', range: { a: [6, 10], b: [2, 5] },
    uk: 'Русалка мала {a} гребінців. Бульк сховав {b} і забув де. Скільки гребінців лишилося в русалки?' },
  { id: 'lazur_pillows', level: 1, kind: 'one', emoji: { a: '☁️', b: '☁️' }, answer: 'a + b', range: { a: [2, 5], b: [2, 5] },
    uk: 'Лазур шила подушки з хмар. Зранку пошила {a}, а ввечері — ще {b}. Скільки подушок вона пошила?' },
  { id: 'iskorka_caves_1', level: 1, kind: 'one', emoji: { a: '🕳️', b: '🕳️' }, answer: 'a + b', range: { a: [2, 5], b: [2, 5] },
    uk: 'Іскорка шукала, хто хропе: у {a} великих печерах і в {b} маленьких. Скільки печер вона оглянула?' },
  // без слотов (число задано перечнем слов), не подвох:
  { id: 'pip_words', level: 1, kind: 'one', answer: 6,
    uk: 'Піп вивчив 4 українські слова, а кіт — 2 англійські: «hello» і «cheese». Скільки слів вони вивчили разом?' },

  // ---------- уровень 2: одно действие, до 20 ----------
  { id: 'dragon_sneeze', level: 2, kind: 'one', emoji: { a: '🐑', b: '🐑' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Дракон Громихало чхнув — і здуло {a} баранчиків. Чхнув ще раз — здуло ще {b}. Скільки всього баранчиків здуло?' },
  { id: 'kakao_sacks', level: 2, kind: 'one', emoji: { a: '📦', b: '📦' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Мельник змолов {a} мішків какао. Чхнув — і все розсипав! Тоді змолов ще {b}. Скільки всього мішків він змолов?' },
  { id: 'bulk_hides', level: 2, kind: 'one', emoji: { a: '⚪', b: '🔘' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Бульк сховав {a} перлин, {b} ґудзиків і свій хвіст. Хвіст знайшовся одразу. Скільки речей ще треба знайти?' },
  { id: 'iskorka_caves_2', level: 2, kind: 'one', emoji: { a: '🕳️', b: '🕳️' }, answer: 'a + b', range: { a: [5, 9], b: [5, 9] },
    uk: 'Іскорка шукала, хто хропе: у {a} великих печерах і в {b} маленьких. Скільки печер вона оглянула?' },
  { id: 'owl_stars', level: 2, kind: 'one', emoji: { a: '⭐', b: '⭐' }, answer: 'a - b', range: { a: [11, 18], b: [3, 9] },
    uk: 'Сова Мудрена нарахувала {a} зірок. Уві сні забула {b}. Скільки зірок вона пам\'ятає?' },
  { id: 'shustrik_nuts', level: 2, kind: 'one', emoji: { a: '🌰', b: '🌰' }, answer: 'a - b', range: { a: [11, 18], b: [3, 9] },
    uk: 'Шустрик сховав {a} горішків і забув, де лежать {b}. Скільки горішків він знайде?' },
  { id: 'fox_secrets', level: 2, kind: 'one', emoji: { a: '🤫', b: '🤫' }, answer: 'a - b', range: { a: [11, 16], b: [4, 9] },
    uk: 'Лисичка мала {a} таємниць. Сороці розповіла {b}. Скільки таємниць ще ніхто не знає?' },
  { id: 'yasen_words', level: 2, kind: 'one', emoji: { a: '💬', b: '💬' }, answer: 'a - b', range: { a: [12, 18], b: [4, 9] },
    uk: 'Старий Ясен знав {a} слів. Задрімав — і забув {b}. Скільки слів він пам\'ятає?' },

  // ---------- уровень 3: одно действие и лишнее число ----------
  { id: 'cat_sleep', level: 3, kind: 'extra', emoji: { a: '🕐', b: '🕐', c: '🌭' }, answer: 'a + b', extra: 'c', range: { a: [6, 9], b: [2, 4], c: [2, 4] },
    uk: 'Кіт спав {a} годин уночі, {b} години вдень і ще з\'їв {c} сосиски. Скільки годин проспав кіт?' },
  { id: 'star_gazer', level: 3, kind: 'extra', emoji: { a: '⭐', b: '☄️', c: '🥪' }, answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Мерехтій побачив на небі {a} зірок і {b} комет. А в кишені — {c} бутерброди! Скільки зірок і комет він побачив?' },
  { id: 'yunga_knots', level: 3, kind: 'extra', emoji: { a: '➰', b: '➰', c: '💦' }, answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Вітерець зав\'язав {a} вузлів на канаті й {b} — на вітрилі. А ще {c} рази впав у воду! Скільки вузлів він зав\'язав?' },
  { id: 'borovik_mushrooms', level: 3, kind: 'extra', emoji: { a: '🍄', b: '🍄', c: '🐛' }, when: ['c < a'], answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'У Боровика росло {a} грибів. Гусінь полоскотала {c} з них. Потім він посадив ще {b}. Скільки грибів тепер?' },
  { id: 'queen_baking', level: 3, kind: 'extra', emoji: { a: '🥧', b: '🎂', c: '🧚' }, answer: 'a + b', extra: 'c', range: { a: [5, 9], b: [5, 9], c: [2, 4] },
    uk: 'Королева спекла {a} пирогів і {b} тортів. На чай прийшли {c} гості. Скільки пирогів і тортів вона спекла?' },

  // ---------- уровень 4: два действия ----------
  { id: 'tyaguchka_cakes', level: 4, kind: 'two', emoji: { a: '🍪', b: '🍪', c: '🍪' }, answer: 'a + b - c', range: { a: [5, 8], b: [5, 8], c: [2, 5] },
    uk: 'Тягучка взяв {a} пряників однією рукою і {b} — другою. Потім {c} з\'їв. Скільки пряників лишилося?' },
  { id: 'tsvirinka_letters', level: 4, kind: 'two', emoji: { a: '✉️', b: '✉️', c: '✉️' }, answer: 'a - b - c', range: { a: [10, 15], b: [2, 4], c: [2, 4] },
    uk: 'Цвірінька несла {a} листів. Вітер забрав {b}, а ще {c} вона загубила. Скільки листів лишилося?' },
  { id: 'kleshnya_soup', level: 4, kind: 'two', emoji: { a: '🌿', b: '🐚', c: '👟' }, answer: 'a + b + c', range: { a: [5, 9], b: [2, 4], c: [2, 2] },
    uk: 'Клешня поклав у суп {a} водоростей, {b} мушлі і {c} свої капці. Скільки всього речей у супі?' },
  { id: 'unicorn_rainbow', level: 4, kind: 'two', emoji: { a: '🟥', b: '🟨', c: '🟦' }, answer: 'a + b + c', range: { a: [2, 4], b: [2, 4], c: [2, 4] },
    uk: 'Єдиноріг з\'їв {a} червоні смужки веселки, {b} жовті й {c} сині. Скільки смужок він з\'їв?' },
  { id: 'captain_jam', level: 4, kind: 'two', emoji: { a: '🍯', b: '🍯', c: '🍯' }, answer: 'a - b - c', range: { a: [10, 14], b: [2, 4], c: [2, 5] }, when: ['a - b - c >= 2'],
    uk: 'Капітан узяв {a} банок варення. Учора з\'їв {b}, а сьогодні — ще {c}. Скільки банок лишилося?' },
  { id: 'queen_tea', level: 4, kind: 'two', emoji: { a: '🧚', b: '🦋', c: '🦋' }, answer: 'a + b - c', range: { a: [5, 8], b: [5, 8], c: [2, 4] },
    uk: 'Королева запросила {a} фей і {b} метеликів. Але {c} гості заблукали. Скільки гостей прийшло?' },

  // уровень 4 одним сложением (заказчик 2026-12-20: «тексты подходят»): сложение у неё бывает впереди вычитания
  { id: 'borovik_cones', level: 4, kind: 'two', emoji: { a: '🌲', b: '🌲', c: '🌲' }, answer: 'a + b + c', range: { a: [2, 5], b: [2, 5], c: [2, 5] },
    uk: 'Боровик знайшов {a:шишка} під ялинкою, {b:шишка} — під сосною і {c:шишка} — у власній кишені. Скільки шишок знайшов Боровик?' },
  { id: 'pastila_flowers', level: 4, kind: 'two', emoji: { a: '🌸', b: '🌸', c: '🌸' }, answer: 'a + b + c', range: { a: [2, 5], b: [2, 5], c: [2, 5] },
    uk: 'Пастила намалювала кремом {a:квітка} на торті, {b:квітка} — на кексі і {c:квітка} — на носі в Желейки. Скільки квіток вона намалювала?' },
  { id: 'bulk_bubbles', level: 4, kind: 'two', emoji: { a: '🫧', b: '🫧', c: '🫧' }, answer: 'a + b + c', range: { a: [2, 5], b: [2, 5], c: [2, 5] },
    uk: 'Бульк надув {a:бульбашка} носом, {b:бульбашка} — хвостом і {c:бульбашка} — вухом. Скільки бульбашок надув Бульк?' },
  { id: 'pushok_menu', level: 4, kind: 'two', emoji: { a: '☁️', b: '☁️', c: '☁️' }, answer: 'a + b + c', range: { a: [2, 5], b: [2, 5], c: [2, 5] },
    uk: 'Пушок з\'їв на сніданок {a:хмаринка}, на обід — {b:хмаринка}, а на вечерю — ще {c:хмаринка}. Скільки хмаринок з\'їв Пушок за день?' },
  { id: 'queen_wreaths', level: 4, kind: 'two', emoji: { a: '🌿', b: '🌿', c: '🌿' }, answer: 'a + b + c', range: { a: [2, 5], b: [2, 5], c: [2, 5] },
    uk: 'Королева сплела {a:віночок} для фей, {b:віночок} — для метеликів і {c:віночок} — для свого кота. Скільки віночків вона сплела?' },
  { id: 'merekhtii_stars', level: 4, kind: 'two', emoji: { a: '⭐', b: '⭐', c: '⭐' }, answer: 'a + b + c', range: { a: [2, 5], b: [2, 5], c: [2, 5] },
    uk: 'Мерехтій запалив {a:зірочка} над морем, {b:зірочка} — над лісом і {c:зірочка} — у себе на хвості. Скільки зірочок він запалив?' },

  // ---------- уровень 5: два действия и лишнее число ----------
  { id: 'turtle_icecream', level: 5, kind: 'extra', emoji: { a: '🍦', b: '🍦', c: '🍦', d: '📅' }, answer: 'a - b - c', extra: 'd', range: { a: [10, 14], b: [2, 4], c: [2, 4], d: [2, 4] },
    uk: 'Панцир ніс {a} порцій морозива. Дорогою {b} розтануло, а {c} він з\'їв. Ішов він {d} дні. Скільки порцій лишилося?' },
  { id: 'mudrena_books', level: 5, kind: 'extra', emoji: { a: '📚', b: '📚', c: '📚', d: '😴' }, answer: 'a - b + c', extra: 'd', range: { a: [8, 12], b: [2, 5], c: [2, 6], d: [2, 4] },
    uk: 'Мудрена дала совенятам {a} книжок. Забрала {b}, а потім дала ще {c}. На уроці спали {d} сови. Скільки книжок тепер у совенят?' },
  { id: 'dragon_marshmallow', level: 5, kind: 'extra', emoji: { a: '🍡', b: '🍡', c: '🍡', d: '🐑' }, answer: 'a - b + c', extra: 'd', range: { a: [8, 12], b: [2, 5], c: [2, 6], d: [5, 9] },
    uk: 'Дракон узяв {a} зефірок. Дмухнув — і {b} полетіло геть. Тоді взяв ще {c}. Дивилося {d} баранчиків. Скільки зефірок у дракона?' },

  { id: 'mudrena_reading', level: 5, kind: 'extra', emoji: { a: '📚', b: '📚', c: '📚', d: '👓' }, answer: 'a + b + c', extra: 'd', range: { a: [2, 5], b: [2, 5], c: [2, 5], d: [2, 6] },
    uk: 'Мудрена прочитала {a:книжка} вранці, {b:книжка} — вдень і {c:книжка} — вночі. Окуляри вона протирала {d:раз}. Скільки книжок вона прочитала?' },
  { id: 'tyaguchka_lollies', level: 5, kind: 'extra', emoji: { a: '🍭', b: '🍭', c: '🍭', d: '🔘' }, answer: 'a + b + c', extra: 'd', range: { a: [2, 5], b: [2, 5], c: [2, 5], d: [2, 6] },
    uk: 'Тягучка купив {a:льодяник} собі, {b:льодяник} — Пастилі і {c:льодяник} — драконові. А в кишені — {d:ґудзик}. Скільки льодяників купив Тягучка?' },

  // ---------- подвохи: фиксированные, наивный ответ обязательно среди вариантов ----------
  { id: 'hedgehog_boots', level: 2, kind: 'trick', answer: 4, naive: 2,
    uk: 'Їжачок Колючка має чотири лапки. На дві він узув червоні чобітки. Скільки лапок у їжачка тепер?' },
  { id: 'owlets_eyes', level: 3, kind: 'trick', answer: 5, naive: 2,
    uk: 'На гілці сиділо п\'ятеро совенят. Троє заплющили очі. Скільки совенят сидить на гілці?' },
  { id: 'smugastyk_stripes', level: 3, kind: 'trick', answer: 8, naive: 5,
    uk: 'Смугастик має вісім смужок. Він стояв на варті три дні. Скільки смужок у Смугастика?' },
  { id: 'cat_tail', level: 3, kind: 'trick', answer: 1, naive: 5,
    uk: 'Кіт грав у хованки. Він сховався п\'ять разів, і щоразу стирчав хвіст. Скільки хвостів у кота?' },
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
