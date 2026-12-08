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
 *   Zephyr's too (recorded 2026-12-05 on the customer's word; the book's voice stood in until then);
 * - `world`: where it is met - a world of src/worlds/, or `book` for the book's own frames, met everywhere;
 * - `variant_of`: the lines that are variants of one (`wb_p_hello_1..4` of `wb_p_hello`): saying the one plays one of
 *   them at random, never the same twice in a row.
 * `npm run voice:sync` writes voice/phrases-en.json from it; src/core/clips-en.json lists the recorded clips, and a
 * line without its clip (or a clip without its line) fails `npm test` (tools/sync_phrases.test.mjs).
 * Ids: `wb_w_<word>` the word, `wb_p_<word>` its phrase, `wb_<frame>` a frame of the book (wordbook §1, §2.1).
 */
export type EnVoiceName = 'Isabella' | 'Zephyr' | 'George';
export interface EnLine { id: string; text: string; uk: string; voice: EnVoiceName; world: string; variant_of?: string }

export const EN_LINES = [
  { id: 'wb_hello', text: "Hello! I'm your word book.", uk: "Привіт! Я — книжка-словничок.", voice: 'Isabella', world: 'book' },
  { id: 'wb_touch', text: "Touch a picture!", uk: "Торкнися картинки — я скажу слово.", voice: 'Isabella', world: 'book' },
  { id: 'wb_new', text: "A new word!", uk: "Нове слово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_listen', text: "Listen…", uk: "Послухай…", voice: 'Isabella', world: 'book' },
  { id: 'wb_find', text: "Find…", uk: "Знайди…", voice: 'Isabella', world: 'book' },
  { id: 'wb_yesno', text: "Yes or no?", uk: "Так чи ні?", voice: 'Isabella', world: 'book' },
  { id: 'wb_letter', text: "What letter?", uk: "Яка перша літера?", voice: 'Isabella', world: 'book' },
  { id: 'wb_yes', text: "Yes! Well done!", uk: "Так! Молодчина!", voice: 'Isabella', world: 'book' },
  { id: 'wb_great', text: "Great!", uk: "Чудово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_again', text: "Let's look again.", uk: "Подивімося ще раз.", voice: 'Isabella', world: 'book' },
  { id: 'wb_page', text: "Turn the page!", uk: "Гортай далі!", voice: 'Isabella', world: 'book' },
  { id: 'wb_bye', text: "See you soon!", uk: "До зустрічі!", voice: 'Isabella', world: 'book' },
  { id: 'wb_w_hello', text: "Hello!", uk: "привіт", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_hello_1', text: "Hello!", uk: "Привіт!", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_p_hello_2', text: "Hello.", uk: "Привіт.", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_p_hello_3', text: "Hello there!", uk: "Ну привіт!", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_p_hello_4', text: "Hi! Hello!", uk: "Привіт! Вітаю!", voice: 'Isabella', world: 'hub', variant_of: 'wb_p_hello' },
  { id: 'wb_w_goodbye', text: "Goodbye.", uk: "бувай", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_goodbye', text: "Goodbye.", uk: "Бувай.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_cat', text: "Cat.", uk: "кіт", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_cat', text: "A cat.", uk: "Кіт.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_bird', text: "Bird.", uk: "птах", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_bird', text: "A little bird.", uk: "Маленька пташка.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_tree', text: "Tree.", uk: "дерево", voice: 'Isabella', world: 'hub' },
  { id: 'wb_p_tree', text: "A big tree.", uk: "Велике дерево.", voice: 'Isabella', world: 'hub' },
  { id: 'wb_w_flower', text: "Flower!", uk: "квітка", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_flower', text: "A red flower.", uk: "Червона квітка.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_butterfly', text: "Butterfly.", uk: "метелик", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_butterfly', text: "A butterfly.", uk: "Метелик.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_bee', text: "Bee.", uk: "бджола", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_bee', text: "A little bee.", uk: "Маленька бджілка.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_house', text: "House.", uk: "будиночок", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_house', text: "A little house.", uk: "Маленький будиночок.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_red', text: "Red.", uk: "червоний", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_red', text: "Red!", uk: "Червоний!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_yellow', text: "Yellow.", uk: "жовтий", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_yellow', text: "Yellow!", uk: "Жовтий!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_pink', text: "Pink.", uk: "рожевий", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_pink', text: "Pink!", uk: "Рожевий!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_one', text: "One.", uk: "один", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_one', text: "One.", uk: "Один.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_two', text: "Two.", uk: "два", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_two', text: "Two.", uk: "Два.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_three', text: "Three.", uk: "три", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_three', text: "Three.", uk: "Три.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_clover', text: "Clover.", uk: "конюшина", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_p_clover', text: "A lucky clover.", uk: "Щаслива конюшина.", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_w_owl', text: "Owl.", uk: "сова", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_owl', text: "An owl.", uk: "Сова.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_fox', text: "Fox.", uk: "лисиця", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_fox', text: "A fox.", uk: "Лисиця.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_hedgehog', text: "Hedgehog.", uk: "їжак", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_hedgehog', text: "A hedgehog.", uk: "Їжак.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_rabbit', text: "Rabbit.", uk: "кролик", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_rabbit', text: "A rabbit.", uk: "Кролик.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_frog', text: "Frog.", uk: "жаба", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_frog', text: "A green frog.", uk: "Зелена жаба.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_mushroom', text: "Mushroom.", uk: "гриб", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_mushroom', text: "A big mushroom.", uk: "Великий гриб.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_green', text: "Green.", uk: "зелений", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_green', text: "Green.", uk: "Зелений.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_four', text: "Four!", uk: "чотири", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_four', text: "Four!", uk: "Чотири!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_five', text: "Five.", uk: "пʼять", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_five', text: "Five.", uk: "Пʼять.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_fern_flower', text: "Fern flower.", uk: "цвіт папороті", voice: 'Isabella', world: 'forest' },
  { id: 'wb_p_fern_flower', text: "A magic fern flower.", uk: "Чарівний цвіт папороті.", voice: 'Isabella', world: 'forest' },
  { id: 'wb_w_fish', text: "Fish.", uk: "риба", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_fish', text: "A fish.", uk: "Риба.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_crab', text: "Crab.", uk: "краб", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_crab', text: "A crab.", uk: "Краб.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_shell', text: "Shell.", uk: "мушля", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_shell', text: "A shell.", uk: "Мушля.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_boat', text: "Boat.", uk: "кораблик", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_boat', text: "A little boat!", uk: "Маленький кораблик!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_blue', text: "Blue.", uk: "синій", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_blue', text: "Blue!", uk: "Синій!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_sun', text: "Sun.", uk: "сонце", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_sun', text: "The sun.", uk: "Сонце.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_pearl', text: "Pearl.", uk: "перлина", voice: 'Isabella', world: 'sea' },
  { id: 'wb_p_pearl', text: "A white pearl.", uk: "Біла перлина.", voice: 'Isabella', world: 'sea' },
  { id: 'wb_w_cake', text: "Cake.", uk: "торт", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_cake', text: "A cake.", uk: "Торт.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_sweet', text: "Sweet.", uk: "цукерка", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_sweet', text: "A sweet.", uk: "Цукерка.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_ice_cream', text: "Ice cream.", uk: "морозиво", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_ice_cream', text: "Ice cream!", uk: "Морозиво!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_biscuit', text: "Biscuit.", uk: "печиво", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_biscuit', text: "A biscuit.", uk: "Печиво.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_apple', text: "Apple.", uk: "яблуко", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_apple', text: "A red apple.", uk: "Червоне яблуко.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_candy', text: "Candy.", uk: "цукерочка", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_p_candy', text: "A golden candy.", uk: "Золота цукерочка.", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_w_cloud', text: "Cloud.", uk: "хмаринка", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_cloud', text: "A cloud.", uk: "Хмаринка.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_rainbow', text: "Rainbow!", uk: "веселка", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_rainbow', text: "A rainbow!", uk: "Веселка!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_star', text: "Star.", uk: "зірка", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_star', text: "A star.", uk: "Зірка.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_balloon', text: "Balloon.", uk: "повітряна кулька", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_balloon', text: "A balloon.", uk: "Повітряна кулька.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_sheep', text: "Sheep.", uk: "вівця", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_sheep', text: "A sheep.", uk: "Вівця.", voice: 'Isabella', world: 'sky' },
  { id: 'wb_w_kite', text: "Kite.", uk: "повітряний змій", voice: 'Isabella', world: 'sky' },
  { id: 'wb_p_kite', text: "A kite in the sky.", uk: "Змій у небі.", voice: 'Isabella', world: 'sky' },
  // Pip (Zephyr, part G): his story of step 2 (lines §3), the three commands of the places of step 2 (§2.2, en-go.ts),
  // his praise (§2.3) - the set (а) of the customer, 2026-11-27, recorded with --max-tries=2
  { id: 'pip_arrive', text: "Hello! Hello! I'm Pip!", uk: "Привіт! Привіт! Я Піп!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_lost', text: "Hello, friend! I'm lost. My home is far away.", uk: "Привіт, подружко! Я загубився. Мій дім далеко.", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_map', text: "The wind took my map. The pieces flew away!", uk: "Вітер забрав мою карту. Шматочки розлетілися!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_help', text: "Can you help me? Please!", uk: "Допоможеш мені? Будь ласка!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_hi_world', text: "Hi! It's me, Pip!", uk: "Привіт! Це я, Піп!", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_look', text: "Look, look!", uk: "Дивись, дивись!", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_piece', text: "A piece of my map! Thank you!", uk: "Шматочок моєї карти! Дякую!", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_mum', text: "I can see my house! My mum and dad live there.", uk: "Я бачу свій дім! Там живуть мої мама й тато.", voice: 'Zephyr', world: 'forest' },
  { id: 'pip_more', text: "More pieces are in other lands.", uk: "Інші шматочки — в інших краях.", voice: 'Zephyr', world: 'fairy' },
  { id: 'pip_wait', text: "Let's fly there later!", uk: "Полетімо туди пізніше!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_star', text: "A golden star! It's for you!", uk: "Золота зірка! Вона для тебе!", voice: 'Zephyr', world: 'fairy' },
  { id: 'en_go_flower', text: "Find a red flower!", uk: "Знайди червону квітку!", voice: 'Zephyr', world: 'fairy' },
  { id: 'en_go_house', text: "Go to the little house!", uk: "Іди до маленького будиночка!", voice: 'Zephyr', world: 'fairy' },
  { id: 'en_go_mushroom', text: "Find a big mushroom!", uk: "Знайди великий гриб!", voice: 'Zephyr', world: 'forest' },
  { id: 'pip_yes_1', text: "Yes! Well done!", uk: "Так! Молодчина!", voice: 'Zephyr', world: 'fairy', variant_of: 'pip_yes' },
  { id: 'pip_yes_2', text: "Great!", uk: "Чудово!", voice: 'Zephyr', world: 'fairy', variant_of: 'pip_yes' },
  { id: 'pip_yes_3', text: "You're so clever!", uk: "Ти така розумна!", voice: 'Zephyr', world: 'fairy', variant_of: 'pip_yes' },
  { id: 'pip_thanks', text: "Hooray! Thank you!", uk: "Ура! Дякую!", voice: 'Zephyr', world: 'fairy' },
  // Season 2, step 3, part A (docs/18-season-2-step3.md), Isabella - Kokoro, free: the frames of the new kinds, the plurals of
  // "give me", the numbers to twenty, the first letters and the heroine's answers of en_talk (read by the book's voice: the
  // customer's 5б, 2026-12-02); Pip's questions of en_talk and his words of tell are his own, Zephyr (recorded 2026-12-05)
  { id: 'wb_give', text: "Give me…", uk: "Дай мені…", voice: 'Isabella', world: 'book' },
  { id: 'wb_and', text: "and…", uk: "і…", voice: 'Isabella', world: 'book' },
  { id: 'wb_read', text: "Read the word!", uk: "Прочитай слово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_which', text: "Which word is it?", uk: "Яке це слово?", voice: 'Isabella', world: 'book' },
  { id: 'wb_build', text: "Make the word!", uk: "Склади слово!", voice: 'Isabella', world: 'book' },
  { id: 'wb_pl_shell', text: "shells", uk: "мушлі", voice: 'Isabella', world: 'sea' },
  { id: 'wb_pl_sweet', text: "sweets", uk: "цукерки", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_pl_star', text: "stars", uk: "зірки", voice: 'Isabella', world: 'sky' },
  { id: 'wb_pl_flower', text: "flowers", uk: "квіти", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_pl_balloon', text: "balloons", uk: "кульки", voice: 'Isabella', world: 'sky' },
  { id: 'wb_pl_apple', text: "apples", uk: "яблука", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_pl_cake', text: "cakes", uk: "торти", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_pl_cloud', text: "clouds", uk: "хмаринки", voice: 'Isabella', world: 'sky' },
  { id: 'wb_pl_mushroom', text: "mushrooms", uk: "гриби", voice: 'Isabella', world: 'forest' },
  { id: 'en_n_6', text: "Six.", uk: "шість", voice: 'Isabella', world: 'book' },
  { id: 'en_n_7', text: "Seven.", uk: "сім", voice: 'Isabella', world: 'book' },
  { id: 'en_n_8', text: "Eight.", uk: "вісім", voice: 'Isabella', world: 'book' },
  { id: 'en_n_9', text: "Nine.", uk: "девʼять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_10', text: "Ten.", uk: "десять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_11', text: "Eleven.", uk: "одинадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_12', text: "Twelve.", uk: "дванадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_13', text: "Thirteen.", uk: "тринадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_14', text: "Fourteen.", uk: "чотирнадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_15', text: "Fifteen.", uk: "пʼятнадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_16', text: "Sixteen.", uk: "шістнадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_17', text: "Seventeen.", uk: "сімнадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_18', text: "Eighteen.", uk: "вісімнадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_19', text: "Nineteen.", uk: "девʼятнадцять", voice: 'Isabella', world: 'book' },
  { id: 'en_n_20', text: "Twenty.", uk: "двадцять", voice: 'Isabella', world: 'book' },
  { id: 'wb_lw_cat', text: "C — cat!", uk: "Літера C — cat!", voice: 'Isabella', world: 'hub' },
  { id: 'wb_lw_bird', text: "B — bird!", uk: "Літера B — bird!", voice: 'Isabella', world: 'hub' },
  { id: 'wb_lw_bee', text: "B — bee!", uk: "Літера B — bee!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_butterfly', text: "B — butterfly!", uk: "Літера B — butterfly!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_tree', text: "T — tree!", uk: "Літера T — tree!", voice: 'Isabella', world: 'hub' },
  { id: 'wb_lw_flower', text: "F — flower!", uk: "Літера F — flower!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_house', text: "H — house!", uk: "Літера H — house!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_red', text: "R — red!", uk: "Літера R — red!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_yellow', text: "Y — yellow!", uk: "Літера Y — yellow!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_pink', text: "P — pink!", uk: "Літера P — pink!", voice: 'Isabella', world: 'fairy' },
  { id: 'wb_lw_green', text: "G — green!", uk: "Літера G — green!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_blue', text: "B — blue!", uk: "Літера B — blue!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_owl', text: "O — owl!", uk: "Літера O — owl!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_fox', text: "F — fox!", uk: "Літера F — fox!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_rabbit', text: "R — rabbit!", uk: "Літера R — rabbit!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_frog', text: "F — frog!", uk: "Літера F — frog!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_mushroom', text: "M — mushroom!", uk: "Літера M — mushroom!", voice: 'Isabella', world: 'forest' },
  { id: 'wb_lw_fish', text: "F — fish!", uk: "Літера F — fish!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_crab', text: "C — crab!", uk: "Літера C — crab!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_boat', text: "B — boat!", uk: "Літера B — boat!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_sun', text: "S — sun!", uk: "Літера S — sun!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_cake', text: "C — cake!", uk: "Літера C — cake!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_lw_biscuit', text: "B — biscuit!", uk: "Літера B — biscuit!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_lw_apple', text: "A — apple!", uk: "Літера A — apple!", voice: 'Isabella', world: 'sweet' },
  { id: 'wb_lw_cloud', text: "C — cloud!", uk: "Літера C — cloud!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_rainbow', text: "R — rainbow!", uk: "Літера R — rainbow!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_star', text: "S — star!", uk: "Літера S — star!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_balloon', text: "B — balloon!", uk: "Літера B — balloon!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_kite', text: "K — kite!", uk: "Літера K — kite!", voice: 'Isabella', world: 'sky' },
  { id: 'wb_lw_pearl', text: "P — pearl!", uk: "Літера P — pearl!", voice: 'Isabella', world: 'sea' },
  { id: 'wb_lw_candy', text: "C — candy!", uk: "Літера C — candy!", voice: 'Isabella', world: 'sweet' },
  { id: 'talk_hello', text: "Hello!", uk: "Привіт!", voice: 'Zephyr', world: 'book' },
  { id: 'talk_bye', text: "Goodbye!", uk: "Бувай!", voice: 'Zephyr', world: 'book' },
  { id: 'talk_thanks', text: "Thank you!", uk: "Дякую!", voice: 'Zephyr', world: 'book' },
  { id: 'talk_fine', text: "How are you?", uk: "Як справи?", voice: 'Zephyr', world: 'book' },
  { id: 'talk_fish', text: "Is it a fish?", uk: "Це риба?", voice: 'Zephyr', world: 'book' },
  { id: 'talk_sun', text: "What colour is the sun?", uk: "Якого кольору сонце?", voice: 'Zephyr', world: 'book' },
  { id: 'talk_stars', text: "How many stars?", uk: "Скільки зірок?", voice: 'Zephyr', world: 'book' },
  { id: 'pip_tell_ask', text: "What does it say?", uk: "Що тут написано?", voice: 'Zephyr', world: 'book' },
  { id: 'pip_tell_thanks', text: "Thank you! Now I know!", uk: "Дякую! Тепер я знаю!", voice: 'Zephyr', world: 'book' },
  { id: 'ans_fine', text: "I'm fine, thank you!", uk: "У мене все добре, дякую!", voice: 'Isabella', world: 'book' },
  { id: 'ans_cake', text: "It's a cake!", uk: "Це торт!", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_can', text: "Yes, I can!", uk: "Так, можу!", voice: 'Isabella', world: 'book' },
  { id: 'ans_good_night', text: "Good night!", uk: "На добраніч!", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_do', text: "Yes, I do!", uk: "Так!", voice: 'Isabella', world: 'book' },
  { id: 'ans_five', text: "I'm five.", uk: "Мені пʼять.", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_am', text: "Yes, I am!", uk: "Так!", voice: 'Isabella', world: 'book' },
  { id: 'ans_blue', text: "It's blue!", uk: "Синій!", voice: 'Isabella', world: 'book' },
  { id: 'ans_fish', text: "It's a fish!", uk: "Це риба!", voice: 'Isabella', world: 'book' },
  { id: 'ans_please', text: "Yes, please!", uk: "Так, будь ласка!", voice: 'Isabella', world: 'book' },
  { id: 'ans_no_cant', text: "No, I can't!", uk: "Ні, не можу!", voice: 'Isabella', world: 'book' },
  { id: 'ans_star', text: "It's a star.", uk: "Це зірка.", voice: 'Isabella', world: 'book' },
  { id: 'ans_welcome', text: "You're welcome!", uk: "Будь ласка!", voice: 'Isabella', world: 'book' },
  { id: 'ans_yes_is', text: "Yes, it is.", uk: "Так.", voice: 'Isabella', world: 'book' },
  { id: 'ans_no_isnt', text: "No, it isn't.", uk: "Ні.", voice: 'Isabella', world: 'book' },
  // Pip's grandpa, the captain (Season 2, step 3, part B: WORLD-28, PLAY-43, PLAY-44; plan §6): George.
  { id: 'gp_found', text: "Pip! There you are! I followed the pieces of your map!", uk: "Піпе! Ось ти де! Я летів за шматочками твоєї карти!", voice: 'George', world: 'sea' },
  { id: 'gp_hello', text: "Hello! I'm Pip's grandpa. I'm a captain!", uk: "Привіт! Я дідусь Піпа. Я капітан!", voice: 'George', world: 'sea' },
  { id: 'gp_map', text: "We need the whole map to fly home.", uk: "Щоб полетіти додому, потрібна вся карта.", voice: 'George', world: 'sea' },
  { id: 'gp_thanks', text: "Thank you for helping Pip!", uk: "Дякую, що допомагаєш Піпу!", voice: 'George', world: 'sea' },
  { id: 'gp_listen', text: "Listen to my story!", uk: "Послухай мою історію!", voice: 'George', world: 'sea' },
  { id: 'gp_find', text: "Can you find it?", uk: "Знайдеш?", voice: 'George', world: 'sea' },
  { id: 'gp_yes_1', text: "Well done, sailor!", uk: "Молодець, морячко!", voice: 'George', world: 'sea', variant_of: 'gp_yes' },
  { id: 'gp_yes_2', text: "Good job!", uk: "Чудова робота!", voice: 'George', world: 'sea', variant_of: 'gp_yes' },
  { id: 'gp_story_sea_1', text: "In the sea, I saw a big crab!", uk: "У морі я бачив великого краба!", voice: 'George', world: 'sea' },
  { id: 'gp_story_sea_2', text: "In the sea, I saw a little fish!", uk: "У морі я бачив маленьку рибку!", voice: 'George', world: 'sea' },
  { id: 'gp_story_sea_3', text: "In the sea, I saw a pink shell!", uk: "У морі я бачив рожеву мушлю!", voice: 'George', world: 'sea' },
  { id: 'gp_story_sweet_1', text: "In the Sweet Land, I saw a big cake!", uk: "У Солодкій країні я бачив великий торт!", voice: 'George', world: 'sweet' },
  { id: 'gp_story_sweet_2', text: "In the Sweet Land, I saw an ice cream!", uk: "У Солодкій країні я бачив морозиво!", voice: 'George', world: 'sweet' },
  { id: 'gp_story_sweet_3', text: "In the Sweet Land, I saw a red sweet!", uk: "У Солодкій країні я бачив червону цукерку!", voice: 'George', world: 'sweet' },
  { id: 'gp_story_sky_1', text: "In the sky, I saw a rainbow!", uk: "На небі я бачив веселку!", voice: 'George', world: 'sky' },
  { id: 'gp_story_sky_2', text: "In the sky, I saw a white cloud!", uk: "На небі я бачив білу хмаринку!", voice: 'George', world: 'sky' },
  { id: 'gp_story_sky_3', text: "In the sky, I saw a little sheep!", uk: "На небі я бачив маленьку овечку!", voice: 'George', world: 'sky' },
  { id: 'gp_hi', text: "Ahoy! Hello again!", uk: "Агов! Знову привіт!", voice: 'George', world: 'sea' },
  { id: 'gp_ready', text: "The map is ready! Let's go home, Pip.", uk: "Карта готова! Летімо додому, Піпе.", voice: 'George', world: 'sea' },
  { id: 'gp_bye', text: "Goodbye! Thank you, little friend!", uk: "До побачення! Дякую, маленька подружко!", voice: 'George', world: 'hub' },
  { id: 'gp_visit', text: "We came to visit you!", uk: "Ми прилетіли в гості!", voice: 'George', world: 'hub' },
  { id: 'talk_how', text: "How are you?", uk: "Як справи?", voice: 'George', world: 'sea' },
  { id: 'talk_help', text: "Can you help Pip?", uk: "Ти можеш допомогти Піпу?", voice: 'George', world: 'sea' },
  { id: 'talk_sea', text: "Do you like the sea?", uk: "Тобі подобається море?", voice: 'George', world: 'sea' },
  { id: 'talk_ready', text: "Are you ready?", uk: "Ти готова?", voice: 'George', world: 'sea' },
  { id: 'talk_cap', text: "What colour is my cap?", uk: "Якого кольору моя кепка?", voice: 'George', world: 'sea' },
  // Pip's lines of step 3 (plan §6): Zephyr (recorded 2026-12-05; the book's voice stood in until then).
  { id: 'pip_grandpa', text: "Grandpa! Grandpa!", uk: "Дідусю! Дідусю!", voice: 'Zephyr', world: 'sea' },
  { id: 'pip_hello_gp', text: "Hello, Grandpa!", uk: "Привіт, дідусю!", voice: 'Zephyr', world: 'sea' },
  { id: 'pip_map_sea', text: "Look! The sea is on my map!", uk: "Дивись! Море є на моїй карті!", voice: 'Zephyr', world: 'sea' },
  { id: 'pip_sky', text: "I love the sky!", uk: "Я люблю небо!", voice: 'Zephyr', world: 'sky' },
  { id: 'pip_ready', text: "My map is ready! I can fly home!", uk: "Моя карта готова! Я можу летіти додому!", voice: 'Zephyr', world: 'sea' },
  { id: 'pip_bye', text: "Goodbye, my friend! I'll come back. I promise!", uk: "До побачення, подружко! Я повернуся. Обіцяю!", voice: 'Zephyr', world: 'hub' },
  { id: 'pip_back', text: "I'm back! Did you miss me?", uk: "Я повернувся! Ти сумувала?", voice: 'Zephyr', world: 'hub' },
  { id: 'en_go_shell', text: "Find a big shell!", uk: "Знайди велику мушлю!", voice: 'Zephyr', world: 'sea' },
  { id: 'en_go_cake', text: "Go to the big cake!", uk: "Іди до великого торта!", voice: 'Zephyr', world: 'sweet' },
  { id: 'en_go_cloud', text: "Find a white cloud!", uk: "Знайди білу хмаринку!", voice: 'Zephyr', world: 'sky' },
  { id: 'talk_hungry', text: "Are you hungry?", uk: "Ти голодна?", voice: 'Zephyr', world: 'sea' },
  { id: 'talk_fly', text: "Can you fly?", uk: "Ти вмієш літати?", voice: 'Zephyr', world: 'sea' },
  { id: 'talk_like', text: "Do you like sweets?", uk: "Тобі подобаються цукерки?", voice: 'Zephyr', world: 'sweet' },
  // the short adventure of a golden star (step 3, PLAY-34; src/game/star-trail.ts): Pip names the place of his gift - in
  // his own voice, Zephyr (recorded 2026-12-05); the sky's places are the beginnings of its bridges, gone to, not looked by
  { id: 'trail_fairy_pond', text: "Look by the pond!", uk: "Подивись біля ставка!", voice: 'Zephyr', world: 'fairy' },
  { id: 'trail_fairy_house', text: "Look by the little house!", uk: "Подивись біля будиночка!", voice: 'Zephyr', world: 'fairy' },
  { id: 'trail_fairy_flowers', text: "Look by the flowers!", uk: "Подивись біля квітів!", voice: 'Zephyr', world: 'fairy' },
  { id: 'trail_forest_glade', text: "Look by the glade!", uk: "Подивись біля галявини!", voice: 'Zephyr', world: 'forest' },
  { id: 'trail_forest_mushroom', text: "Look by the big mushroom!", uk: "Подивись біля гриба!", voice: 'Zephyr', world: 'forest' },
  { id: 'trail_forest_stream', text: "Look by the stream!", uk: "Подивись біля струмка!", voice: 'Zephyr', world: 'forest' },
  { id: 'trail_sea_pink_shell', text: "Look by the pink shell!", uk: "Подивись біля рожевої мушлі!", voice: 'Zephyr', world: 'sea' },
  { id: 'trail_sea_white_shell', text: "Look by the white shell!", uk: "Подивись біля білої мушлі!", voice: 'Zephyr', world: 'sea' },
  { id: 'trail_sea_gold_shell', text: "Look by the golden shell!", uk: "Подивись біля золотої мушлі!", voice: 'Zephyr', world: 'sea' },
  { id: 'trail_sweet_pink_cake', text: "Look by the pink cake!", uk: "Подивись біля рожевого торта!", voice: 'Zephyr', world: 'sweet' },
  { id: 'trail_sweet_chocolate_cake', text: "Look by the chocolate cake!", uk: "Подивись біля шоколадного торта!", voice: 'Zephyr', world: 'sweet' },
  { id: 'trail_sweet_yellow_cake', text: "Look by the yellow cake!", uk: "Подивись біля жовтого торта!", voice: 'Zephyr', world: 'sweet' },
  { id: 'trail_sky_mills', text: "Go to the mills!", uk: "Біжи до млинів!", voice: 'Zephyr', world: 'sky' },
  { id: 'trail_sky_pier', text: "Go to the pier!", uk: "Біжи до причалу!", voice: 'Zephyr', world: 'sky' },
  { id: 'trail_sky_observatory', text: "Go to the observatory!", uk: "Біжи до обсерваторії!", voice: 'Zephyr', world: 'sky' },
  { id: 'trail_found', text: "You found it!", uk: "Ти знайшла!", voice: 'Zephyr', world: 'book' },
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
    for (const f of ['text', 'uk'] as const) if (!l[f].trim()) throw new Error(`English line "${l.id}" has no ${f}`);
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
