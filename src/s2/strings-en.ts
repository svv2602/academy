/**
 * The list of the English lines (idea/proposal/season2-step2-plan-2026-11-27, part B): every line said in English, with
 * its clip `en/<id>.mp3` (public/en/, the lazy bank of src/core/voice-en.ts). The Ukrainian list is src/ui/strings.ts
 * (`recordingList`, voice/phrases.json); this one is apart: its voices are not the game's five, and an English line is
 * never handed to the device's synthesizer (it speaks Ukrainian).
 * - `text`: what the clip says, British English (the customer, R11);
 * - `uk`, `ru`: its translation, the small caption under it;
 * - `voice`: Isabella - the talking book (Kokoro, recorded free, idea/proposal/season2-wordbook-2026-11-26/record.py);
 *   Zephyr - Pip, the sixth voice of the game (R12), recorded by tools/gen_voice.py `--en` on the customer's word only;
 *   George - Pip's grandpa, the captain (WORLD-28; Kokoro, recorded free as Isabella is); Pip's lines of step 3 are
 *   Isabella's until Zephyr records them (the customer's 8а of 2026-12-02);
 * - `world`: where it is met - a world of src/worlds/, or `book` for the book's own frames, met everywhere;
 * - `variant_of`: the lines that are variants of one (`wb_p_hello_1..4` of `wb_p_hello`): saying the one plays one of
 *   them at random, never the same twice in a row.
 * `npm run voice:sync` writes voice/phrases-en.json from it; src/core/clips-en.json lists the recorded clips, and a
 * line without its clip (or a clip without its line) fails `npm test` (tools/sync_phrases.test.mjs).
 * Ids: `wb_w_<word>` the word, `wb_p_<word>` its phrase, `wb_<frame>` a frame of the book (wordbook §1, §2.1).
 */
export type EnVoiceName = 'Isabella' | 'Zephyr' | 'George';
export interface EnLine { id: string; text: string; uk: string; ru: string; voice: EnVoiceName; world: string; variant_of?: string }

export const EN_LINES = [
  { id: 'wb_hello', text: "Hello! I'm your word book.", uk: "Привіт! Я — книжка-словничок.", ru: "Привет! Я — книжка-словарик.", voice: 'Isabella', world: 'book' },
  { id: 'wb_touch', text: "Touch a picture!", uk: "Торкнися картинки — я скажу слово.", ru: "Коснись картинки — я скажу слово.", voice: 'Isabella', world: 'book' },
  { id: 'wb_new', text: "A new word!", uk: "Нове слово!", ru: "Новое слово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_listen', text: "Listen…", uk: "Послухай…", ru: "Послушай…", voice: 'Isabella', world: 'book' },
  { id: 'wb_find', text: "Find…", uk: "Знайди…", ru: "Найди…", voice: 'Isabella', world: 'book' },
  { id: 'wb_yesno', text: "Yes or no?", uk: "Так чи ні?", ru: "Да или нет?", voice: 'Isabella', world: 'book' },
  { id: 'wb_letter', text: "What letter?", uk: "Яка перша літера?", ru: "Какая первая буква?", voice: 'Isabella', world: 'book' },
  { id: 'wb_yes', text: "Yes! Well done!", uk: "Так! Молодчина!", ru: "Да! Молодец!", voice: 'Isabella', world: 'book' },
  { id: 'wb_great', text: "Great!", uk: "Чудово!", ru: "Отлично!", voice: 'Isabella', world: 'book' },
  { id: 'wb_again', text: "Let's look again.", uk: "Подивімося ще раз.", ru: "Посмотрим ещё раз.", voice: 'Isabella', world: 'book' },
  { id: 'wb_page', text: "Turn the page!", uk: "Гортай далі!", ru: "Листай дальше!", voice: 'Isabella', world: 'book' },
  { id: 'wb_bye', text: "See you soon!", uk: "До зустрічі!", ru: "До встречи!", voice: 'Isabella', world: 'book' },
  { id: 'wb_w_hello', text: "Hello!", uk: "привіт", ru: "привет", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_hello_1', text: "Hello!", uk: "Привіт!", ru: "Привет!", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_p_hello_2', text: "Hello.", uk: "Привіт.", ru: "Привет.", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_p_hello_3', text: "Hello there!", uk: "Ну привіт!", ru: "Ну привет!", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_p_hello_4', text: "Hi! Hello!", uk: "Привіт! Вітаю!", ru: "Привет! Здравствуй!", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_w_goodbye', text: "Goodbye.", uk: "бувай", ru: "пока", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_goodbye', text: "Goodbye.", uk: "Бувай.", ru: "Пока.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_cat', text: "Cat.", uk: "кіт", ru: "кот", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_cat', text: "A cat.", uk: "Кіт.", ru: "Кот.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_bird', text: "Bird.", uk: "птах", ru: "птица", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_bird', text: "A little bird.", uk: "Маленька пташка.", ru: "Маленькая птичка.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_tree', text: "Tree.", uk: "дерево", ru: "дерево", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_tree', text: "A big tree.", uk: "Велике дерево.", ru: "Большое дерево.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_flower', text: "Flower!", uk: "квітка", ru: "цветок", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_flower', text: "A red flower.", uk: "Червона квітка.", ru: "Красный цветок.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_butterfly', text: "Butterfly.", uk: "метелик", ru: "бабочка", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_butterfly', text: "A butterfly.", uk: "Метелик.", ru: "Бабочка.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_bee', text: "Bee.", uk: "бджола", ru: "пчела", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_bee', text: "A little bee.", uk: "Маленька бджілка.", ru: "Маленькая пчёлка.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_house', text: "House.", uk: "будиночок", ru: "домик", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_house', text: "A little house.", uk: "Маленький будиночок.", ru: "Маленький домик.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_red', text: "Red.", uk: "червоний", ru: "красный", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_red', text: "Red!", uk: "Червоний!", ru: "Красный!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_yellow', text: "Yellow.", uk: "жовтий", ru: "жёлтый", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_yellow', text: "Yellow!", uk: "Жовтий!", ru: "Жёлтый!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_pink', text: "Pink.", uk: "рожевий", ru: "розовый", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_pink', text: "Pink!", uk: "Рожевий!", ru: "Розовый!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_one', text: "One.", uk: "один", ru: "один", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_one', text: "One.", uk: "Один.", ru: "Один.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_two', text: "Two.", uk: "два", ru: "два", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_two', text: "Two.", uk: "Два.", ru: "Два.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_three', text: "Three.", uk: "три", ru: "три", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_three', text: "Three.", uk: "Три.", ru: "Три.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_clover', text: "Clover.", uk: "конюшина", ru: "клевер", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_clover', text: "A lucky clover.", uk: "Щаслива конюшина.", ru: "Счастливый клевер.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_owl', text: "Owl.", uk: "сова", ru: "сова", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_owl', text: "An owl.", uk: "Сова.", ru: "Сова.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_fox', text: "Fox.", uk: "лисиця", ru: "лиса", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_fox', text: "A fox.", uk: "Лисиця.", ru: "Лиса.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_hedgehog', text: "Hedgehog.", uk: "їжак", ru: "ёжик", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_hedgehog', text: "A hedgehog.", uk: "Їжак.", ru: "Ёжик.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_rabbit', text: "Rabbit.", uk: "кролик", ru: "кролик", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_rabbit', text: "A rabbit.", uk: "Кролик.", ru: "Кролик.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_frog', text: "Frog.", uk: "жаба", ru: "лягушка", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_frog', text: "A green frog.", uk: "Зелена жаба.", ru: "Зелёная лягушка.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_mushroom', text: "Mushroom.", uk: "гриб", ru: "гриб", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_mushroom', text: "A big mushroom.", uk: "Великий гриб.", ru: "Большой гриб.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_green', text: "Green.", uk: "зелений", ru: "зелёный", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_green', text: "Green.", uk: "Зелений.", ru: "Зелёный.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_four', text: "Four!", uk: "чотири", ru: "четыре", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_four', text: "Four!", uk: "Чотири!", ru: "Четыре!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_five', text: "Five.", uk: "пʼять", ru: "пять", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_five', text: "Five.", uk: "Пʼять.", ru: "Пять.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_fern_flower', text: "Fern flower.", uk: "цвіт папороті", ru: "цветок папоротника", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_fern_flower', text: "A magic fern flower.", uk: "Чарівний цвіт папороті.", ru: "Волшебный цветок папоротника.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_fish', text: "Fish.", uk: "риба", ru: "рыба", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_fish', text: "A fish.", uk: "Риба.", ru: "Рыба.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_crab', text: "Crab.", uk: "краб", ru: "краб", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_crab', text: "A crab.", uk: "Краб.", ru: "Краб.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_shell', text: "Shell.", uk: "мушля", ru: "ракушка", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_shell', text: "A shell.", uk: "Мушля.", ru: "Ракушка.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_boat', text: "Boat.", uk: "кораблик", ru: "кораблик", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_boat', text: "A little boat!", uk: "Маленький кораблик!", ru: "Маленький кораблик!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_blue', text: "Blue.", uk: "синій", ru: "синий", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_blue', text: "Blue!", uk: "Синій!", ru: "Синий!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_sun', text: "Sun.", uk: "сонце", ru: "солнце", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_sun', text: "The sun.", uk: "Сонце.", ru: "Солнце.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_pearl', text: "Pearl.", uk: "перлина", ru: "жемчужина", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_pearl', text: "A white pearl.", uk: "Біла перлина.", ru: "Белая жемчужина.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_cake', text: "Cake.", uk: "торт", ru: "торт", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_cake', text: "A cake.", uk: "Торт.", ru: "Торт.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_sweet', text: "Sweet.", uk: "цукерка", ru: "конфета", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_sweet', text: "A sweet.", uk: "Цукерка.", ru: "Конфета.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_ice_cream', text: "Ice cream.", uk: "морозиво", ru: "мороженое", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_ice_cream', text: "Ice cream!", uk: "Морозиво!", ru: "Мороженое!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_biscuit', text: "Biscuit.", uk: "печиво", ru: "печенье", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_biscuit', text: "A biscuit.", uk: "Печиво.", ru: "Печенье.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_apple', text: "Apple.", uk: "яблуко", ru: "яблоко", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_apple', text: "A red apple.", uk: "Червоне яблуко.", ru: "Красное яблоко.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_candy', text: "Candy.", uk: "цукерочка", ru: "конфетка", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_candy', text: "A golden candy.", uk: "Золота цукерочка.", ru: "Золотая конфетка.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_cloud', text: "Cloud.", uk: "хмаринка", ru: "облачко", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_cloud', text: "A cloud.", uk: "Хмаринка.", ru: "Облачко.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_rainbow', text: "Rainbow!", uk: "веселка", ru: "радуга", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_rainbow', text: "A rainbow!", uk: "Веселка!", ru: "Радуга!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_star', text: "Star.", uk: "зірка", ru: "звезда", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_star', text: "A star.", uk: "Зірка.", ru: "Звезда.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_balloon', text: "Balloon.", uk: "повітряна кулька", ru: "воздушный шарик", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_balloon', text: "A balloon.", uk: "Повітряна кулька.", ru: "Воздушный шарик.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_sheep', text: "Sheep.", uk: "вівця", ru: "овечка", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_sheep', text: "A sheep.", uk: "Вівця.", ru: "Овечка.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_kite', text: "Kite.", uk: "повітряний змій", ru: "воздушный змей", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_kite', text: "A kite in the sky.", uk: "Змій у небі.", ru: "Змей в небе.", voice: 'Isabella', world: 'sky' },
  // Pip (Zephyr, part G): his story of step 2 (lines §3), the three commands of the places of step 2 (§2.2, en-go.ts),
  // his praise (§2.3) - the set (а) of the customer, 2026-11-27, recorded with --max-tries=2
  { id: 'pip_arrive', text: "Hello! Hello! I'm Pip!", uk: "Привіт! Привіт! Я Піп!", ru: "Привет! Привет! Я Пип!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_lost', text: "Hello, friend! I'm lost. My home is far away.", uk: "Привіт, подружко! Я загубився. Мій дім далеко.", ru: "Привет, подружка! Я потерялся. Мой дом далеко.", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_map', text: "The wind took my map. The pieces flew away!", uk: "Вітер забрав мою карту. Шматочки розлетілися!", ru: "Ветер унёс мою карту. Кусочки разлетелись!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_help', text: "Can you help me? Please!", uk: "Допоможеш мені? Будь ласка!", ru: "Поможешь мне? Пожалуйста!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_hi_world', text: "Hi! It's me, Pip!", uk: "Привіт! Це я, Піп!", ru: "Привет! Это я, Пип!", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_look', text: "Look, look!", uk: "Дивись, дивись!", ru: "Смотри, смотри!", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_piece', text: "A piece of my map! Thank you!", uk: "Шматочок моєї карти! Дякую!", ru: "Кусочек моей карты! Спасибо!", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_mum', text: "I can see my house! My mum and dad live there.", uk: "Я бачу свій дім! Там живуть мої мама й тато.", ru: "Я вижу свой дом! Там живут мои мама и папа.", voice: 'Zephyr', world: 'forest' },
  { id: 'pip_more', text: "More pieces are in other lands.", uk: "Інші шматочки — в інших краях.", ru: "Другие кусочки — в других краях.", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_wait', text: "Let's fly there later!", uk: "Полетімо туди пізніше!", ru: "Полетим туда позже!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_star', text: "A golden star! It's for you!", uk: "Золота зірка! Вона для тебе!", ru: "Золотая звезда! Она для тебя!", voice: 'Zephyr', world: 'fairy' },
  { id: 'en_go_flower', text: "Find a red flower!", uk: "Знайди червону квітку!", ru: "Найди красный цветок!", voice: 'Zephyr', world: 'fairy' },
  { id: 'en_go_house', text: "Go to the little house!", uk: "Іди до маленького будиночка!", ru: "Иди к маленькому домику!", voice: 'Zephyr', world: 'fairy' },
  { id: 'en_go_mushroom', text: "Find a big mushroom!", uk: "Знайди великий гриб!", ru: "Найди большой гриб!", voice: 'Zephyr', world: 'forest' },
  { id: 'pip_yes_1', text: "Yes! Well done!", uk: "Так! Молодчина!", ru: "Да! Молодец!", voice: 'Zephyr', world: 'fairy', variant_of: 'pip_yes' },
  { id: 'pip_yes_2', text: "Great!", uk: "Чудово!", ru: "Отлично!", voice: 'Zephyr', world: 'fairy', variant_of: 'pip_yes' },
  { id: 'pip_yes_3', text: "You're so clever!", uk: "Ти така розумна!", ru: "Ты такая умница!", voice: 'Zephyr', world: 'fairy', variant_of: 'pip_yes' },
  { id: 'pip_thanks', text: "Hooray! Thank you!", uk: "Ура! Дякую!", ru: "Ура! Спасибо!", voice: 'Zephyr', world: 'fairy' },
  // Season 2, step 3, part A (docs/18-season-2-step3.md), Isabella - Kokoro, free: the frames of the new kinds, the plurals of
  // "give me", the numbers to twenty, the first letters, Pip's questions of en_talk and his words of tell (Isabella until
  // Zephyr records them, R32) and the heroine's answers of en_talk (read by the book's voice: the customer's 5б, 2026-12-02)
  { id: 'wb_give', text: "Give me…", uk: "Дай мені…", ru: "Дай мне…", voice: 'Isabella', world: 'book' },
  { id: 'wb_and', text: "and…", uk: "і…", ru: "и…", voice: 'Isabella', world: 'book' },
  { id: 'wb_read', text: "Read the word!", uk: "Прочитай слово!", ru: "Прочитай слово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_which', text: "Which word is it?", uk: "Яке це слово?", ru: "Какое это слово?", voice: 'Isabella', world: 'book' },
  { id: 'wb_build', text: "Make the word!", uk: "Склади слово!", ru: "Составь слово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_pl_shell', text: "shells", uk: "мушлі", ru: "ракушки", voice: 'Isabella', world: 'sea' },
  { id: 'wb_pl_sweet', text: "sweets", uk: "цукерки", ru: "конфеты", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_pl_star', text: "stars", uk: "зірки", ru: "звёзды", voice: 'Isabella', world: 'sky' },
  { id: 'wb_pl_flower', text: "flowers", uk: "квіти", ru: "цветы", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_pl_balloon', text: "balloons", uk: "кульки", ru: "шарики", voice: 'Isabella', world: 'sky' },
  { id: 'wb_pl_apple', text: "apples", uk: "яблука", ru: "яблоки", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_pl_cake', text: "cakes", uk: "торти", ru: "торты", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_pl_cloud', text: "clouds", uk: "хмаринки", ru: "облачка", voice: 'Isabella', world: 'sky' },
  { id: 'wb_pl_mushroom', text: "mushrooms", uk: "гриби", ru: "грибы", voice: 'Isabella', world: 'forest' },
  { id: 'en_n_6', text: "Six.", uk: "шість", ru: "шесть", voice: 'Isabella', world: 'book' },
  { id: 'en_n_7', text: "Seven.", uk: "сім", ru: "семь", voice: 'Isabella', world: 'book' },
  { id: 'en_n_8', text: "Eight.", uk: "вісім", ru: "восемь", voice: 'Isabella', world: 'book' },
  { id: 'en_n_9', text: "Nine.", uk: "девʼять", ru: "девять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_10', text: "Ten.", uk: "десять", ru: "десять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_11', text: "Eleven.", uk: "одинадцять", ru: "одиннадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_12', text: "Twelve.", uk: "дванадцять", ru: "двенадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_13', text: "Thirteen.", uk: "тринадцять", ru: "тринадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_14', text: "Fourteen.", uk: "чотирнадцять", ru: "четырнадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_15', text: "Fifteen.", uk: "пʼятнадцять", ru: "пятнадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_16', text: "Sixteen.", uk: "шістнадцять", ru: "шестнадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_17', text: "Seventeen.", uk: "сімнадцять", ru: "семнадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_18', text: "Eighteen.", uk: "вісімнадцять", ru: "восемнадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_19', text: "Nineteen.", uk: "девʼятнадцять", ru: "девятнадцать", voice: 'Isabella', world: 'book' },
  { id: 'en_n_20', text: "Twenty.", uk: "двадцять", ru: "двадцать", voice: 'Isabella', world: 'book' },
  { id: 'wb_lw_cat', text: "C — cat!", uk: "Літера C — cat!", ru: "Буква C — cat!", voice: 'Isabella', world: 'hub' },
  { id: 'wb_lw_bird', text: "B — bird!", uk: "Літера B — bird!", ru: "Буква B — bird!", voice: 'Isabella', world: 'hub' },
  { id: 'wb_lw_bee', text: "B — bee!", uk: "Літера B — bee!", ru: "Буква B — bee!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_butterfly', text: "B — butterfly!", uk: "Літера B — butterfly!", ru: "Буква B — butterfly!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_tree', text: "T — tree!", uk: "Літера T — tree!", ru: "Буква T — tree!", voice: 'Isabella', world: 'hub' },
  { id: 'wb_lw_flower', text: "F — flower!", uk: "Літера F — flower!", ru: "Буква F — flower!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_house', text: "H — house!", uk: "Літера H — house!", ru: "Буква H — house!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_red', text: "R — red!", uk: "Літера R — red!", ru: "Буква R — red!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_yellow', text: "Y — yellow!", uk: "Літера Y — yellow!", ru: "Буква Y — yellow!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_pink', text: "P — pink!", uk: "Літера P — pink!", ru: "Буква P — pink!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_green', text: "G — green!", uk: "Літера G — green!", ru: "Буква G — green!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_blue', text: "B — blue!", uk: "Літера B — blue!", ru: "Буква B — blue!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_owl', text: "O — owl!", uk: "Літера O — owl!", ru: "Буква O — owl!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_fox', text: "F — fox!", uk: "Літера F — fox!", ru: "Буква F — fox!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_rabbit', text: "R — rabbit!", uk: "Літера R — rabbit!", ru: "Буква R — rabbit!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_frog', text: "F — frog!", uk: "Літера F — frog!", ru: "Буква F — frog!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_mushroom', text: "M — mushroom!", uk: "Літера M — mushroom!", ru: "Буква M — mushroom!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_fish', text: "F — fish!", uk: "Літера F — fish!", ru: "Буква F — fish!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_crab', text: "C — crab!", uk: "Літера C — crab!", ru: "Буква C — crab!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_boat', text: "B — boat!", uk: "Літера B — boat!", ru: "Буква B — boat!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_sun', text: "S — sun!", uk: "Літера S — sun!", ru: "Буква S — sun!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_cake', text: "C — cake!", uk: "Літера C — cake!", ru: "Буква C — cake!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_lw_biscuit', text: "B — biscuit!", uk: "Літера B — biscuit!", ru: "Буква B — biscuit!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_lw_apple', text: "A — apple!", uk: "Літера A — apple!", ru: "Буква A — apple!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_lw_cloud', text: "C — cloud!", uk: "Літера C — cloud!", ru: "Буква C — cloud!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_rainbow', text: "R — rainbow!", uk: "Літера R — rainbow!", ru: "Буква R — rainbow!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_star', text: "S — star!", uk: "Літера S — star!", ru: "Буква S — star!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_balloon', text: "B — balloon!", uk: "Літера B — balloon!", ru: "Буква B — balloon!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_kite', text: "K — kite!", uk: "Літера K — kite!", ru: "Буква K — kite!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_pearl', text: "P — pearl!", uk: "Літера P — pearl!", ru: "Буква P — pearl!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_candy', text: "C — candy!", uk: "Літера C — candy!", ru: "Буква C — candy!", voice: 'Isabella', world: 'sweet' },
  { id: 'talk_hello', text: "Hello!", uk: "Привіт!", ru: "Привет!", voice: 'Isabella', world: 'book' },
  { id: 'talk_bye', text: "Goodbye!", uk: "Бувай!", ru: "Пока!", voice: 'Isabella', world: 'book' },
  { id: 'talk_thanks', text: "Thank you!", uk: "Дякую!", ru: "Спасибо!", voice: 'Isabella', world: 'book' },
  { id: 'talk_fine', text: "How are you?", uk: "Як справи?", ru: "Как дела?", voice: 'Isabella', world: 'book' },
  { id: 'talk_fish', text: "Is it a fish?", uk: "Це риба?", ru: "Это рыба?", voice: 'Isabella', world: 'book' },
  { id: 'talk_sun', text: "What colour is the sun?", uk: "Якого кольору сонце?", ru: "Какого цвета солнце?", voice: 'Isabella', world: 'book' },
  { id: 'talk_stars', text: "How many stars?", uk: "Скільки зірок?", ru: "Сколько звёзд?", voice: 'Isabella', world: 'book' },
  { id: 'pip_tell_ask', text: "What does it say?", uk: "Що тут написано?", ru: "Что тут написано?", voice: 'Isabella', world: 'book' },
  { id: 'pip_tell_thanks', text: "Thank you! Now I know!", uk: "Дякую! Тепер я знаю!", ru: "Спасибо! Теперь я знаю!", voice: 'Isabella', world: 'book' },
  { id: 'ans_fine', text: "I'm fine, thank you!", uk: "У мене все добре, дякую!", ru: "У меня всё хорошо, спасибо!", voice: 'Isabella', world: 'book' },
  { id: 'ans_cake', text: "It's a cake!", uk: "Це торт!", ru: "Это торт!", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_can', text: "Yes, I can!", uk: "Так, можу!", ru: "Да, могу!", voice: 'Isabella', world: 'book' },
  { id: 'ans_good_night', text: "Good night!", uk: "На добраніч!", ru: "Спокойной ночи!", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_do', text: "Yes, I do!", uk: "Так!", ru: "Да!", voice: 'Isabella', world: 'book' },
  { id: 'ans_five', text: "I'm five.", uk: "Мені пʼять.", ru: "Мне пять.", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_am', text: "Yes, I am!", uk: "Так!", ru: "Да!", voice: 'Isabella', world: 'book' },
  { id: 'ans_blue', text: "It's blue!", uk: "Синій!", ru: "Синий!", voice: 'Isabella', world: 'book' },
  { id: 'ans_fish', text: "It's a fish!", uk: "Це риба!", ru: "Это рыба!", voice: 'Isabella', world: 'book' },
  { id: 'ans_please', text: "Yes, please!", uk: "Так, будь ласка!", ru: "Да, пожалуйста!", voice: 'Isabella', world: 'book' },
  { id: 'ans_no_cant', text: "No, I can't!", uk: "Ні, не можу!", ru: "Нет, не могу!", voice: 'Isabella', world: 'book' },
  { id: 'ans_star', text: "It's a star.", uk: "Це зірка.", ru: "Это звезда.", voice: 'Isabella', world: 'book' },
  { id: 'ans_welcome', text: "You're welcome!", uk: "Будь ласка!", ru: "Пожалуйста!", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_is', text: "Yes, it is.", uk: "Так.", ru: "Да.", voice: 'Isabella', world: 'book' },
  { id: 'ans_no_isnt', text: "No, it isn't.", uk: "Ні.", ru: "Нет.", voice: 'Isabella', world: 'book' },
  // Pip's grandpa, the captain (Season 2, step 3, part B: WORLD-28, PLAY-43, PLAY-44; plan §6): George.
  { id: 'gp_found', text: "Pip! There you are! I followed the pieces of your map!", uk: "Піпе! Ось ти де! Я летів за шматочками твоєї карти!", ru: "Пип! Вот ты где! Я летел за кусочками твоей карты!", voice: 'George', world: 'sea' },
  { id: 'gp_hello', text: "Hello! I'm Pip's grandpa. I'm a captain!", uk: "Привіт! Я дідусь Піпа. Я капітан!", ru: "Привет! Я дедушка Пипа. Я капитан!", voice: 'George', world: 'sea' },
  { id: 'gp_map', text: "We need the whole map to fly home.", uk: "Щоб полетіти додому, потрібна вся карта.", ru: "Чтобы полететь домой, нужна вся карта.", voice: 'George', world: 'sea' },
  { id: 'gp_thanks', text: "Thank you for helping Pip!", uk: "Дякую, що допомагаєш Піпу!", ru: "Спасибо, что помогаешь Пипу!", voice: 'George', world: 'sea' },
  { id: 'gp_listen', text: "Listen to my story!", uk: "Послухай мою історію!", ru: "Послушай мою историю!", voice: 'George', world: 'sea' },
  { id: 'gp_find', text: "Can you find it?", uk: "Знайдеш?", ru: "Найдёшь?", voice: 'George', world: 'sea' },
  { id: 'gp_yes_1', text: "Well done, sailor!", uk: "Молодець, морячко!", ru: "Молодец, морячка!", voice: 'George', world: 'sea', variant_of: 'gp_yes' },
  { id: 'gp_yes_2', text: "Good job!", uk: "Чудова робота!", ru: "Отличная работа!", voice: 'George', world: 'sea', variant_of: 'gp_yes' },
  { id: 'gp_story_sea_1', text: "In the sea, I saw a big crab!", uk: "У морі я бачив великого краба!", ru: "В море я видел большого краба!", voice: 'George', world: 'sea' },
  { id: 'gp_story_sea_2', text: "In the sea, I saw a little fish!", uk: "У морі я бачив маленьку рибку!", ru: "В море я видел маленькую рыбку!", voice: 'George', world: 'sea' },
  { id: 'gp_story_sea_3', text: "In the sea, I saw a pink shell!", uk: "У морі я бачив рожеву мушлю!", ru: "В море я видел розовую ракушку!", voice: 'George', world: 'sea' },
  { id: 'gp_story_sweet_1', text: "In the Sweet Land, I saw a big cake!", uk: "У Солодкій країні я бачив великий торт!", ru: "В Сладкой стране я видел большой торт!", voice: 'George', world: 'sweet' },
  { id: 'gp_story_sweet_2', text: "In the Sweet Land, I saw an ice cream!", uk: "У Солодкій країні я бачив морозиво!", ru: "В Сладкой стране я видел мороженое!", voice: 'George', world: 'sweet' },
  { id: 'gp_story_sweet_3', text: "In the Sweet Land, I saw a red sweet!", uk: "У Солодкій країні я бачив червону цукерку!", ru: "В Сладкой стране я видел красную конфету!", voice: 'George', world: 'sweet' },
  { id: 'gp_story_sky_1', text: "In the sky, I saw a rainbow!", uk: "На небі я бачив веселку!", ru: "На небе я видел радугу!", voice: 'George', world: 'sky' },
  { id: 'gp_story_sky_2', text: "In the sky, I saw a white cloud!", uk: "На небі я бачив білу хмаринку!", ru: "На небе я видел белое облачко!", voice: 'George', world: 'sky' },
  { id: 'gp_story_sky_3', text: "In the sky, I saw a little sheep!", uk: "На небі я бачив маленьку овечку!", ru: "На небе я видел маленькую овечку!", voice: 'George', world: 'sky' },
  { id: 'gp_hi', text: "Ahoy! Hello again!", uk: "Агов! Знову привіт!", ru: "Эй! Снова привет!", voice: 'George', world: 'sea' },
  { id: 'gp_ready', text: "The map is ready! Let's go home, Pip.", uk: "Карта готова! Летімо додому, Піпе.", ru: "Карта готова! Летим домой, Пип.", voice: 'George', world: 'sea' },
  { id: 'gp_bye', text: "Goodbye! Thank you, little friend!", uk: "До побачення! Дякую, маленька подружко!", ru: "До свидания! Спасибо, маленькая подружка!", voice: 'George', world: 'hub' },
  { id: 'gp_visit', text: "We came to visit you!", uk: "Ми прилетіли в гості!", ru: "Мы прилетели в гости!", voice: 'George', world: 'hub' },
  { id: 'talk_how', text: "How are you?", uk: "Як справи?", ru: "Как дела?", voice: 'George', world: 'sea' },
  { id: 'talk_help', text: "Can you help Pip?", uk: "Ти можеш допомогти Піпу?", ru: "Ты можешь помочь Пипу?", voice: 'George', world: 'sea' },
  { id: 'talk_sea', text: "Do you like the sea?", uk: "Тобі подобається море?", ru: "Тебе нравится море?", voice: 'George', world: 'sea' },
  { id: 'talk_ready', text: "Are you ready?", uk: "Ти готова?", ru: "Ты готова?", voice: 'George', world: 'sea' },
  { id: 'talk_cap', text: "What colour is my cap?", uk: "Якого кольору моя кепка?", ru: "Какого цвета моя кепка?", voice: 'George', world: 'sea' },
  // Pip's lines of step 3 (plan §6): Isabella's until Zephyr records them (the customer's 8а of 2026-12-02).
  { id: 'pip_grandpa', text: "Grandpa! Grandpa!", uk: "Дідусю! Дідусю!", ru: "Дедушка! Дедушка!", voice: 'Isabella', world: 'sea' },
  { id: 'pip_hello_gp', text: "Hello, Grandpa!", uk: "Привіт, дідусю!", ru: "Привет, дедушка!", voice: 'Isabella', world: 'sea' },
  { id: 'pip_map_sea', text: "Look! The sea is on my map!", uk: "Дивись! Море є на моїй карті!", ru: "Смотри! Море есть на моей карте!", voice: 'Isabella', world: 'sea' },
  { id: 'pip_sky', text: "I love the sky!", uk: "Я люблю небо!", ru: "Я люблю небо!", voice: 'Isabella', world: 'sky' },
  { id: 'pip_ready', text: "My map is ready! I can fly home!", uk: "Моя карта готова! Я можу летіти додому!", ru: "Моя карта готова! Я могу полететь домой!", voice: 'Isabella', world: 'sea' },
  { id: 'pip_bye', text: "Goodbye, my friend! I'll come back. I promise!", uk: "До побачення, подружко! Я повернуся. Обіцяю!", ru: "До свидания, подружка! Я вернусь. Обещаю!", voice: 'Isabella', world: 'hub' },
  { id: 'pip_back', text: "I'm back! Did you miss me?", uk: "Я повернувся! Ти сумувала?", ru: "Я вернулся! Ты скучала?", voice: 'Isabella', world: 'hub' },
  { id: 'en_go_shell', text: "Find a big shell!", uk: "Знайди велику мушлю!", ru: "Найди большую ракушку!", voice: 'Isabella', world: 'sea' },
  { id: 'en_go_cake', text: "Go to the big cake!", uk: "Іди до великого торта!", ru: "Иди к большому торту!", voice: 'Isabella', world: 'sweet' },
  { id: 'en_go_cloud', text: "Find a white cloud!", uk: "Знайди білу хмаринку!", ru: "Найди белое облачко!", voice: 'Isabella', world: 'sky' },
  { id: 'talk_hungry', text: "Are you hungry?", uk: "Ти голодна?", ru: "Ты голодная?", voice: 'Isabella', world: 'sea' },
  { id: 'talk_fly', text: "Can you fly?", uk: "Ти вмієш літати?", ru: "Ты умеешь летать?", voice: 'Isabella', world: 'sea' },
  { id: 'talk_like', text: "Do you like sweets?", uk: "Тобі подобаються цукерки?", ru: "Тебе нравятся конфеты?", voice: 'Isabella', world: 'sweet' },
  // the short adventure of a golden star (step 3, PLAY-34; src/game/star-trail.ts): Pip names the place of his gift - the
  // book's voice until his own (R32); the sky's places are the beginnings of its bridges, gone to, not looked by
  { id: 'trail_fairy_pond', text: "Look by the pond!", uk: "Подивись біля ставка!", ru: "Посмотри у пруда!", voice: 'Isabella', world: 'fairy' },
  { id: 'trail_fairy_house', text: "Look by the little house!", uk: "Подивись біля будиночка!", ru: "Посмотри у домика!", voice: 'Isabella', world: 'fairy' },
  { id: 'trail_fairy_flowers', text: "Look by the flowers!", uk: "Подивись біля квітів!", ru: "Посмотри у цветов!", voice: 'Isabella', world: 'fairy' },
  { id: 'trail_forest_glade', text: "Look by the glade!", uk: "Подивись біля галявини!", ru: "Посмотри у поляны!", voice: 'Isabella', world: 'forest' },
  { id: 'trail_forest_mushroom', text: "Look by the big mushroom!", uk: "Подивись біля гриба!", ru: "Посмотри у гриба!", voice: 'Isabella', world: 'forest' },
  { id: 'trail_forest_stream', text: "Look by the stream!", uk: "Подивись біля струмка!", ru: "Посмотри у ручья!", voice: 'Isabella', world: 'forest' },
  { id: 'trail_sea_pink_shell', text: "Look by the pink shell!", uk: "Подивись біля рожевої мушлі!", ru: "Посмотри у розовой ракушки!", voice: 'Isabella', world: 'sea' },
  { id: 'trail_sea_white_shell', text: "Look by the white shell!", uk: "Подивись біля білої мушлі!", ru: "Посмотри у белой ракушки!", voice: 'Isabella', world: 'sea' },
  { id: 'trail_sea_gold_shell', text: "Look by the golden shell!", uk: "Подивись біля золотої мушлі!", ru: "Посмотри у золотой ракушки!", voice: 'Isabella', world: 'sea' },
  { id: 'trail_sweet_pink_cake', text: "Look by the pink cake!", uk: "Подивись біля рожевого торта!", ru: "Посмотри у розового торта!", voice: 'Isabella', world: 'sweet' },
  { id: 'trail_sweet_chocolate_cake', text: "Look by the chocolate cake!", uk: "Подивись біля шоколадного торта!", ru: "Посмотри у шоколадного торта!", voice: 'Isabella', world: 'sweet' },
  { id: 'trail_sweet_yellow_cake', text: "Look by the yellow cake!", uk: "Подивись біля жовтого торта!", ru: "Посмотри у жёлтого торта!", voice: 'Isabella', world: 'sweet' },
  { id: 'trail_sky_mills', text: "Go to the mills!", uk: "Біжи до млинів!", ru: "Беги к мельницам!", voice: 'Isabella', world: 'sky' },
  { id: 'trail_sky_pier', text: "Go to the pier!", uk: "Біжи до причалу!", ru: "Беги к причалу!", voice: 'Isabella', world: 'sky' },
  { id: 'trail_sky_observatory', text: "Go to the observatory!", uk: "Біжи до обсерваторії!", ru: "Беги к обсерватории!", voice: 'Isabella', world: 'sky' },
  { id: 'trail_found', text: "You found it!", uk: "Ти знайшла!", ru: "Ты нашла!", voice: 'Isabella', world: 'book' },
] as const satisfies readonly EnLine[];

/** The id of a line of the list. */
export type EnId = (typeof EN_LINES)[number]['id'];
/** What can be said: a line, or the name a set of variants shares (`variant_of`). */
export type EnKey = EnId | NonNullable<Extract<(typeof EN_LINES)[number], { variant_of: string }>['variant_of']>;

/** The lines by id. */
export const EN: ReadonlyMap<string, EnLine> = new Map(EN_LINES.map((l) => [l.id, l]));
/** The variants of each set, by the name it shares, in the order of the list. */
export const VARIANTS: ReadonlyMap<string, readonly string[]> = (() => {
  const out = new Map<string, string[]>();
  for (const l of EN_LINES as readonly EnLine[]) if (l.variant_of) out.set(l.variant_of, [...(out.get(l.variant_of) ?? []), l.id]);
  return out;
})();

/** A row of voice/phrases-en.json, what is recorded: the text, its intonation (always `en`), the voice, the world. */
export type EnRow = [text: string, style: 'en', voice: EnVoiceName, world: string];
/**
 * What is sent for recording (`npm run voice:sync` writes it to voice/phrases-en.json; tools/gen_voice.py `--en` records
 * the Zephyr rows, the Isabella ones are Kokoro's). Throws on a list that cannot be recorded: an id twice, an empty
 * text or translation, a placeholder (an English clip never carries the child's name), a voice that is neither of the
 * two, a set of variants named as a line, or a set of one.
 */
export function englishRows(lines: readonly EnLine[] = EN_LINES): Record<string, EnRow> {
  const out: Record<string, EnRow> = {};
  const ids = new Set(lines.map((l) => l.id));
  const sets = new Map<string, number>();
  for (const l of lines) {
    if (Object.hasOwn(out, l.id)) throw new Error(`English line "${l.id}" is listed twice (one id, one clip)`);
    if (!/^[a-z][a-z0-9_]*$/.test(l.id)) throw new Error(`English line "${l.id}": an id is lower case letters, digits and _`);
    for (const f of ['text', 'uk', 'ru'] as const) if (!l[f].trim()) throw new Error(`English line "${l.id}" has no ${f}`);
    if (/[{}]/.test(l.text)) throw new Error(`English line "${l.id}" has a placeholder: ${l.text}`);
    if (l.voice !== 'Isabella' && l.voice !== 'Zephyr' && l.voice !== 'George') throw new Error(`English line "${l.id}": the voice ${String(l.voice)} is none of Isabella, Zephyr, George`);
    if (l.variant_of !== undefined) {
      if (ids.has(l.variant_of)) throw new Error(`English line "${l.id}": its set "${l.variant_of}" is the id of a line`);
      sets.set(l.variant_of, (sets.get(l.variant_of) ?? 0) + 1);
    }
    out[l.id] = [l.text, 'en', l.voice, l.world];
  }
  for (const [set, n] of sets) if (n < 2) throw new Error(`the variants of "${set}": a set of ${n} is no choice`);
  return out;
}
