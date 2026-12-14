/** UI and subtitle text: Ukrainian only (the customer 2026-12-08: «2 - русский - убираем»), the voice too. */
export type Lang = 'uk';
/** The shared strings; a world's own lines are in src/worlds/<id>/strings.ts. */
const S = {
  uk: {
    title: 'Академія чарівних світів', play: 'Грати', cont: 'Продовжити', again: 'Почати спочатку',
    dress: 'Сукня', name: 'Як тебе звати?', namePh: 'Імʼя', hair: 'Волосся', loading: 'Чари завантажуються…', jump: 'Стриб', talk: 'Привіт!', take: 'Взяти', open: 'Відкрити', brew: 'Зварити', board: 'Дошка', board_title: 'Чарівна дошка', board_days: 'Днів поспіль: {n}', board_earn: 'Можна заробити:', board_choose: 'Обери знахідку', treat: 'Пригостити',
    welcome_back: 'З поверненням{, name}! Продовжимо нашу пригоду?',
    found: 'Знайдено!', ok: 'Далі',
    // --- the shared conversation (a world's own lines are in src/worlds/<id>/strings.ts)
    npc_next: 'Чудово! А ось іще одне завдання.',
    npc_again: 'Пограємо ще разок?',
    // LEARN-28: after a clean solve the character offers a harder example (the child chooses)
    npc_harder: 'Оце так! А складніше зможеш?',
    go_next: 'Біжи за іскорками до нового друга!',
    // TECH-09: the cat at the portal of a world that is not downloaded, without the network (src/game/gate.ts)
    need_net: 'Щоб відкрити цей портал, потрібен інтернет. Попроси дорослих увімкнути його.',
    t_count: 'Скільки їх тут? Торкайся і рахуй.', t_add: 'Скільки буде разом?', t_sub: 'Дехто втік. Скільки залишилось?',
    t_compare_more: 'Де більше?', t_compare_less: 'Де менше?', t_pattern: 'Що буде далі?', t_odd: 'Що тут зайве?',
    // LEARN-18, find the differences: the task, its short repeat, its hints (half, then a quarter of a picture glows)
    t_diff: 'Знайди відмінності!', h_diff: 'Чим ці картинки різняться?', h1_diff: 'Подивись уважно на цю половинку.', h2_diff: 'Одна сховалася ось у цьому куточку!',
    // LEARN-19, the puzzle: the task, its short repeat, its hint by time (the place of one piece glows)
    t_puzzle: 'Давай складемо картинку!', h_puzzle: 'Куди піде цей шматочок?', h1_puzzle: 'Подивись, ось його місце!',
    t_pairs: 'Знайди однакові картки.', t_order: 'Натискай числа від найменшого.', t_sort: 'Поклади кристал у кошик такого ж кольору.',
    t_simon_watch: 'Дивись і запамʼятовуй!', t_simon_repeat: 'Тепер повтори!',
    h_count: 'Порахуймо разом!', h_left: 'Порахуймо тих, хто залишився.', h_compare: 'Порахуй тут і тут.', h_pattern: 'Подивись, що повторюється.',
    h_odd: 'Хто не схожий на інших?', h_order: 'Яке число найменше?', h_sort: 'Якого кольору кристал?', h_simon: 'Подивись іще раз.',
    // --- the kinds and variants of LEARN-06…09 and R38: their questions
    t_missing: 'Скільки не вистачає до потрібного числа?', t_house: 'Яке число сховалося в будиночку?',
    t_before: 'Яке число стоїть перед цим числом?', t_after: 'Яке число стоїть після цього числа?',
    t_signs: 'Порівняй числа. Який знак поставимо: більше, менше чи дорівнює?',
    t_sort_two: 'Поклади кожну фігурку в кошик за кольором і формою.',
    // --- the hint in three steps (LEARN-10, HINTS.md of the run): h1_ - the way, said only; h2_ - solved together; h3_ - the answer glows.
    // The older h_ lines keep their keys (a clip is named by its key) and stand at the step HINTS.md gives them.
    h1_count: 'Торкайся кожного по одному, щоб нікого не пропустити.', h1_ten: 'Повна рамка — це десять. Далі рахуй від десяти.',
    h2_ten: 'Тут уже десять. Рахуймо далі разом!', h1_add: 'Запамʼятай, скільки в першій групі, і рахуй далі по одному.',
    h1_add_cross: 'Спочатку доповни до десяти, а потім додай те, що залишилось.', h2_add_cross: 'Рахуймо разом: спершу до десяти, а потім ще трохи.',
    h1_sub: 'Тих, хто втік, не рахуй. Рахуй тільки тих, хто залишився.',
    h1_sub_cross: 'Спочатку забери стільки, щоб лишилося десять, а потім забери решту.', h2_sub_cross: 'Рахуймо разом: спершу забираємо до десяти, а потім ще.',
    h2_compare: 'Порахуймо разом кожну групу.', h1_compare_num: 'Коли рахуєш, більше число звучить пізніше.',
    h2_compare_num: 'Покладемо обидва числа предметами і порівняємо разом.',
    h1_signs: 'Знак відкриває ротик до більшого числа. Для однакових чисел — знак дорівнює.',
    h2_signs: 'Покладемо обидва числа предметами. Складемо їх парами і подивимось, де більше.',
    h2_order: 'Рахуймо разом від одного. Яке число зустрінемо першим?',
    h1_neighbors: 'Порахуй по доріжці від початку і дійди до пропуску.', h2_neighbors: 'Рахуймо разом по доріжці, клітинка за клітинкою.',
    h1_missing: 'Почни з числа, яке вже є, і рахуй далі до потрібного.', h1_missing_ten: 'Спочатку дорахуй до десяти, а потім далі до потрібного.',
    h2_missing: 'Рахуймо далі разом і подивимось, скільки додали.',
    h1_house: 'Число на даху — це дві частини разом. Скільки бракує до нього?', h2_house: 'Рахуймо разом від числа у віконці до числа на даху.',
    // numbers to 100 (LEARN-44): a ten is a strip, a one a dot (src/game/taskviews/tens.ts)
    h1_tens: 'Смужка — це десяток, а крапка — одиниця. Спершу рахуй десятки, а потім одиниці.',
    h2_tens: 'Рахуймо разом: спершу десятками, а потім по одному.',
    h1_add_tens: 'Спочатку доповни до круглого числа, а потім додай решту.',
    h1_sub_tens: 'Спочатку забери стільки, щоб вийшло кругле число, а потім забери решту.',
    h2_signs_tens: 'Порівняймо спершу десятки. Якщо десятків порівну, порівняймо одиниці.',
    h2_pattern: 'Дивись, ось що повторюється. Продовжимо разом!', h1_pattern_grow: 'Порахуй, скільки в кожній групі. Як росте ряд?',
    h2_pattern_grow: 'Рахуймо разом, скільки предметів у кожній групі.',
    h1_pattern_two: 'Тут змінюються і колір, і предмет. Подивись на кожне окремо.', h2_pattern_two: 'Спочатку знайдемо, як іде колір, а потім — предмет.',
    h1_simon: 'Коли кнопка засвітиться, тихенько назви її колір.', h1_simon_long: 'Запамʼятовуй кольори по два разом, так легше.',
    h1_odd_shape: 'Колір у всіх однаковий. Подивись на форму і на розмір.', h1_odd_two: 'Подивись і на колір, і на форму. Хто тут інший?',
    h2_odd: 'Знайдемо разом тих, хто схожий між собою.', h2_sort: 'Знайдемо разом кошик такого ж кольору.',
    h1_sort_two: 'Подивись на колір і на форму. Потрібен кошик, де збігається і те, і те.', h2_sort_two: 'Спочатку знайдемо колір, а потім форму.',
    h3_show: 'Подивись, що світиться. Це підказка для тебе.',
    // --- LEARN-27, the tasks "in breadth" at the top level, numbers to 20: three addends, a chain of two actions, two
    // expressions compared, the number missing in a subtraction, a problem in two actions; their questions and hints.
    // The second step of sum3 is h2_add_cross, both steps of story are those of chain.
    t_sum3: 'Скільки буде всього разом?', t_chain: 'Порахуй по черзі. Скільки вийде?',
    t_exprs: 'Порахуй обидва приклади. Який знак поставимо?', t_gap: 'Скільки забрали?',
    t_story: 'Подивись, що сталося. Скільки стало?',
    // the funny word problems (LEARN-41, PLAY-63): the cat's question of one, and its offer of the problem of the day
    t_riddle: 'Прочитай задачку і порахуй!', riddle_offer: 'У мене є смішна задачка! Хочеш?',
    // the condition of a task written on its panel (the customer's «делаем, старые удаляем» of 2026-12-11): the questions
    // above (t_*) and these with the numbers of the very example are read, never said; who gives the task says one of
    // the general lines `task_go_*` (the customer's «тексты ок, убирай «Ось тобі завдання!»» of 2026-12-11)
    task_go_1: 'Розвʼяжи мою задачку!', task_go_2: 'Ану, прочитай і подумай!', task_go_3: 'Спробуєш? Прочитай уважно.',
    cond_add: 'Скільки буде {a} + {b}?', cond_sub: 'Скільки буде {a} − {b}?',
    cond_before: 'Яке число стоїть перед числом {a}?', cond_after: 'Яке число стоїть після числа {a}?',
    cond_count_apple: 'Скільки тут яблук?', cond_count_strawberry: 'Скільки тут полуниць?', cond_count_candy: 'Скільки тут цукерок?',
    cond_count_balloon: 'Скільки тут кульок?', cond_count_car: 'Скільки тут машинок?', cond_count_flower: 'Скільки тут квіточок?',
    cond_count_star: 'Скільки тут зірочок?', cond_count_fish: 'Скільки тут рибок?', cond_count_butterfly: 'Скільки тут метеликів?',
    cond_count_ladybug: 'Скільки тут сонечок?',
    // «Міри», the school of the sea (src/game/tasks/measure.ts): the questions, and the units written under the picture
    t_metres: 'Скільки тут метрів?', t_metres_more: 'На скільки метрів одна довша за другу?',
    t_litres: 'Скільки тут літрів?', t_litres_left: 'Скільки літрів залишилось?', t_kilos: 'Скільки кілограмів важить?',
    u_m: 'м', u_l: 'л', u_kg: 'кг',
    // the reserve's steps of «Міри» (the same file, modes `cm` and `weigh`): read on the panel, never spoken
    t_cm_longer: 'Що довше?', t_cm_shorter: 'Що коротше?', t_cm: 'Скільки тут сантиметрів?',
    t_cm_more: 'На скільки сантиметрів одне довше за друге?', t_cm_dm: 'Скільки це сантиметрів?',
    t_kg_heavier: 'Що важче?', t_kg_lighter: 'Що легше?', t_kg_more: 'На скільки кілограмів одне важче за друге?',
    t_grams: 'Скільки грамів важить?', u_cm: 'см', u_dm: 'дм', u_g: 'г',
    // «Час», the time of the reserve (src/game/tasks/clock.ts): the questions and the written answers, never spoken
    t_time_part: 'Коли це буває?', t_time_hour: 'Котра година?', t_time_later: 'Котра година буде пізніше?',
    cond_time_later: 'Котра година буде через {n} години?',
    // the reserve's feeding clock (src/game/worldtasks/feeding.ts): the question and its condition, in the bubble, never spoken
    t_feed: 'Який годинник показує час годування?',
    cond_feed_hour: 'Годуємо о {t}. Який годинник показує цей час?',
    cond_feed_half: 'Годуємо о {t}. Який годинник показує цей час?',
    cond_feed_later: 'Зараз {t}. Годуємо через {n} години. Який годинник покаже час годування?',
    day_morning: 'ранок', day_day: 'день', day_evening: 'вечір', day_night: 'ніч',
    half_1: 'пів на першу', half_2: 'пів на другу', half_3: 'пів на третю', half_4: 'пів на четверту', half_5: 'пів на пʼяту', half_6: 'пів на шосту', half_7: 'пів на сьому', half_8: 'пів на восьму', half_9: 'пів на девʼяту', half_10: 'пів на десяту', half_11: 'пів на одинадцяту', half_12: 'пів на дванадцяту',
    h1_sum3: 'Знайди два числа, які разом дають десять. Почни з них.',
    h1_chain: 'Спочатку зроби першу дію, а потім другу.', h2_chain: 'Рахуймо разом, дія за дією.',
    h1_exprs: 'Спочатку порахуй, скільки ліворуч, а потім — скільки праворуч.', h2_exprs: 'Порахуймо разом кожен бік і порівняємо.',
    h1_gap: 'Рахуй від меншого числа до більшого. Стільки й забрали.', h2_gap: 'Рахуймо разом тих, кого забрали.',
    place: 'Скласти',
    // a place to sit up high (src/game/perch.ts): the action button, never spoken
    perch_sit: '🪑 Посидіти',
    // --- collection & parents
    col_title: 'Мої скарби', col_stars: 'Зірочки', parents: 'Для батьків', close: 'Закрити',
    gate_q: 'Розділ для дорослих. Скільки буде {a} × {b}?', p_title: 'Батьківський розділ', p_version: 'Версія',
    // PLAY-22: the controls in the parents' section; read by the grown-ups only, never spoken
    p_ctl: 'Керування', p_ctl_note: 'Діє одразу і зберігається разом із грою.',
    // the parents' report (src/game/answers.ts): a view of the section of its own
    p_rep: 'Звіт', p_rep_note: 'Останні 20 відповідей кожної навички: зелена — з першої спроби. Тиждень — проти попереднього. Довга відповідь рівень не підвищує.',
    p_rep_none: 'ще не траплялася', p_rep_advice: 'порада кота сьогодні', p_rep_advice_done: 'зроблено', p_rep_of: '{n} з {of}', p_rep_sec: '{n} с', p_rep_hard: 'важко',
    p2_band: 'Рахунок у межах:', p2_band_none: 'не вибрано', p2_band_10: 'до 10', p2_band_20: 'до 20',
    book_riddles_t: 'Розвʼязані задачки',
    p_rep_tales: 'Історії задачок', p_rep_tale_first: 'з першої спроби', p_rep_tale_try: 'з {n}-ї спроби', p_rep_tale_closed: 'закрито',
    p_rep_slow: 'довгих {n}', p_rep_away: 'з перервою {n}',
    p_rep_up: '▲ краще', p_rep_same: '● так само', p_rep_down: '▼ важче', p_rep_world: 'завдання у світі',
    ty_count: 'лічба', ty_add: 'додавання', ty_sub: 'віднімання', ty_compare: 'більше-менше', ty_signs: 'знаки порівняння',
    ty_order: 'числовий ряд', ty_neighbors: 'сусіди числа', ty_pattern: 'закономірність', ty_pairs: 'пари', ty_simon: 'повтори мелодію',
    ty_odd: 'що зайве', ty_sort: 'сортування', ty_missing: 'склад числа', ty_house: 'будиночок числа', ty_diff: 'знайди відмінності', ty_puzzle: 'пазл',
    ty_sum3: 'три доданки', ty_gap: 'віднімання з пропуском', ty_chain: 'дві дії', ty_exprs: 'порівняння прикладів', ty_story: 'задача на дві дії', ty_riddle: 'смішні задачки',
    ty_seq: 'числова закономірність', ty_rowfix: 'ряд фігур', ty_figcount: 'скільки фігур', ty_matrix: 'таблиця фігур', ty_latin: 'квадрат із картинок', ty_sticks: 'палички',
    p_ctl_speed: 'Швидкість героїні', p_ctl_speed_less: 'Повільно', p_ctl_speed_normal: 'Звичайно', p_ctl_speed_more: 'Швидко',
    p_ctl_cam: 'Камера', p_ctl_cam_less: 'Ближче', p_ctl_cam_normal: 'Звичайно', p_ctl_cam_more: 'Далі',
    p_ctl_joy: 'Джойстик', p_ctl_joy_less: 'Менший', p_ctl_joy_normal: 'Звичайний', p_ctl_joy_more: 'Більший',
    p_hints: 'Підказки кота', p_hints_world: 'Як у світі', p_hints_always: 'Завжди', p_hints_asked: 'На прохання', p_ctl_look: 'Поворот камери', p_ctl_look_less: 'Повільніше', p_ctl_look_normal: 'Звичайно', p_ctl_look_more: 'Швидше',
    // TECH-13: the state of a new version in the version line of the parents' section; read by the grown-ups only, never spoken
    p_upd_loading: 'завантажується оновлення', p_upd_ready: 'нова версія готова', p_upd_differs: 'є нова версія',
    p_upd_title: 'Оновлення', p_upd_check: 'Перевірити оновлення', p_upd_now: 'Оновити зараз', p_upd_checking: 'перевіряю…',
    p_upd_at: 'перевірено о {t}', p_upd_latest: 'версія остання', p_upd_found: 'знайдено нову версію', p_upd_offline: 'немає мережі',
    p_upd_failed: 'не вдалося — спробуйте ще раз', p_upd_never: 'від запуску ще не перевіряли',
    p_upd_note: 'Гра шукає нову версію сама і вмикає її під час запуску або після перерви від 30 хвилин. Тут це можна зробити зараз: гра збережеться і відкриється заново.',
    // the save kept by the browser and the journal of errors (src/core/persist.ts, src/core/errlog.ts), not spoken
    p_safe: 'Збереження захищене: {v}', p_safe_yes: 'так', p_safe_no: 'ні', p_safe_unknown: 'невідомо',
    p_err_open: 'Помилки: {n}', p_err_none: 'Помилок не було.', p_err_copy: 'Скопіювати', p_err_copied: 'Скопійовано.',
    p_err_note: 'Скопіюй і надішли розробнику: тут лише текст помилок — без гри й без імені.',
    p_upd_diag: 'версія {c} · сторінка {own} · воркер {served} · чекає {w} · завантажується {i}',
    p_upd_diag2: 'перевірка: {asked} · повернення: {back}', p_upd_hours: '{n} год',
    p_upd_d_latest: 'остання', p_upd_d_found: 'нова', p_upd_d_offline: 'без мережі', p_upd_d_failed: 'помилка',
    p_upd_b_short: 'коротко', p_upd_b_start: 'старт', p_upd_b_asking: 'питаю', p_upd_b_nothing: 'нема чого', p_upd_b_busy: 'зайнято',
    'p_upd_b_other-page': 'інше вікно', p_upd_b_taken: 'оновлення',
    sk_count: 'Лічба', sk_add: 'Додавання', sk_sub: 'Віднімання', sk_compare: 'Порівняння', sk_logic: 'Логіка',
    p_skill: 'Навичка', p_level: 'Рівень', p_tasks: 'Завдань', p_first: 'З першої спроби', p_errors: 'Помилок',
    p_diff: 'Складність', d0: 'Авто', d1: 'Легко', d2: 'Середньо', d3: 'Складно',
    // --- the skills after LEARN-03 and R34, the level fixed per skill (LEARN-15), the week and the hard examples (PLAY-15)
    sk_series: 'Числовий ряд', sk_pattern: 'Закономірності', sk_memory: 'Памʼять', sk_classify: 'Класифікація', sk_compose: 'Склад числа', sk_attention: 'Уважність', sk_assemble: 'Складання картинки',
    sk_en_words: 'Англійські слова', sk_en_phrases: 'Англійські фрази', sk_en_read: 'Читання англійською', sk_read: 'Читання', sk_problems: 'Задачі', sk_measure: 'Міри', sk_time: 'Час',
    // «Табель», the book's page of the schools (src/ui/book-school.ts), and the cards of the sea's nature (src/game/school.ts):
    // read in the book, not spoken there - Pantsyr says each card in the sea as he gives it (src/worlds/sea/strings.ts)
    school_title: 'Табель', school_lessons: 'Уроків: {n}',
    // «Карта року» (src/ui/book-year.ts, WORLD-31): the page, a cell waiting or not yet, the stickers, the cards of the customs
    year_title: 'Карта року', year_waits: 'Тут ще чекає житель.', year_cloud: 'Ця пора тут ще попереду.',
    year_st_fairy_winter: 'Сніговик', year_st_fairy_spring: 'Писанка', year_st_fairy_summer: 'Вінок на Купала', year_st_fairy_autumn: 'Листя',
    year_st_forest_winter: 'Сліди на снігу', year_st_forest_spring: 'Підсніжники', year_st_forest_summer: 'Ягоди', year_st_forest_autumn: 'Жолуді',
    year_st_sea_winter: 'Вогники під кригою', year_st_sea_spring: 'Мальки', year_st_sea_summer: 'Мушлі', year_st_sea_autumn: 'Після шторму',
    year_st_sweet_winter: 'Цукрові сніжинки', year_st_sweet_spring: 'Клумба', year_st_sweet_summer: 'Обжинки', year_st_sweet_autumn: 'Ярмарок',
    year_st_sky_winter: 'Годівничка', year_st_sky_spring: 'Шпаківня', year_st_sky_summer: 'Повітряні змії', year_st_sky_autumn: 'Відліт птахів',
    custom_oak_spring: 'Дуб навесні', custom_oak_spring_f1: 'Навесні з бруньок розпускається листя.', custom_oak_spring_f2: 'Дуб цвіте сережками, а вітер розносить пилок.',
    custom_oak_autumn: 'Дуб восени', custom_oak_autumn_f1: 'Восени достигають жолуді.', custom_oak_autumn_f2: 'Дуб скидає листя, щоб перезимувати.',
    custom_koliadky: 'Колядки', custom_koliadky_f1: 'Колядники ходять від хати до хати й співають пісні-побажання.', custom_koliadky_f2: 'Колядники носять із собою зірку.',
    custom_sviatvechir: 'Святвечір', custom_sviatvechir_f1: 'Вечеряти на Святвечір сідають, коли на небі засяє перша зірка.',
    custom_sviatvechir_f2: 'На святковому столі — дванадцять пісних страв, і серед них обовʼязково кутя.',
    card_dolphin: 'Афаліна', card_dolphin_fact: 'Афаліни живуть невеликими групами. Рибу вони шукають за допомогою звуків.',
    card_seahorse: 'Морський коник', card_seahorse_fact: 'Малят морського коника виношує тато — у сумці під хвостом.',
    card_pelican: 'Рожевий пелікан', card_pelican_fact: 'Пелікан черпає рибу мішком під дзьобом, як сачком.',
    card_cormorant: 'Великий баклан', card_cormorant_fact: 'Баклан пірнає і ловить рибу під водою.',
    card_crab: 'Мармуровий краб', card_crab_fact: 'Мармуровий краб живе на каменях біля самого берега.',
    card_gull: 'Жовтоногий мартин', card_gull_fact: 'Мартини гніздяться колоніями на островах.',
    reserve_card_new: 'Нова картка в книзі — {name}!', reserve_cards_title: 'Звірі заповідника',
    // the cards of the reserve's four lands but the coast (its six are the school's above): the trail camera's (src/game/reserve-cards.ts),
    // the facts of docs/worlds/world-6-facts.md
    card_lagopus: 'Песець', card_lagopus_fact: 'У більшості песців узимку шубка біла, а влітку сіро-бура.',
    card_narwhal: 'Нарвал', card_narwhal_fact: 'У самця нарвала довгий «ріг» — це зуб! Він виростає до трьох метрів.',
    card_polarbear: 'Білий ведмідь', card_polarbear_fact: 'Хутро здається білим, а шкіра під ним — чорна!',
    card_caribou: 'Північний олень', card_caribou_fact: 'Це єдині олені, в яких роги бувають і в тата, і в мами!',
    card_snowyowl: 'Біла сова', card_snowyowl_fact: 'Більшість сов полює вночі, а біла сова часто полює вдень.',
    card_walrus: 'Морж', card_walrus_fact: 'Морж чіпляється іклами за кригу й так вилазить із води!',
    card_camel: 'Верблюд одногорбий', card_camel_fact: 'У горбі не вода, а жир — запас сили.',
    card_fennec: 'Фенек', card_fennec_fact: 'Вуха завдовжки 10–15 сантиметрів! Ними він охолоджується і чує, як під піском ворушиться здобич.',
    card_meerkat: 'Сурикат', card_meerkat_fact: 'Один сурикат стоїть на задніх лапках і пильнує, а інші шукають їжу.',
    card_moloch: 'Молох', card_moloch_fact: 'Молох збирає воду шкірою: тоненькими рівчачками між лусками вона сама біжить йому до рота.',
    card_tortoise: 'Пустельна черепаха', card_tortoise_fact: 'Майже все життя проводить у норі під землею.',
    card_viper: 'Рогата гадюка', card_viper_fact: 'У багатьох над очима ріжки, а ще вона закопується в пісок і чатує на здобич.',
    card_bear: 'Бурий ведмідь', card_bear_fact: 'Узимку ведмідь спить у барлозі, який сам собі облаштовує.',
    card_boar: 'Кабан', card_boar_fact: 'Маленькі кабанчики смугасті — у траві їх важко помітити.',
    card_vulpes: 'Лисиця руда', card_vulpes_fact: 'Лисиця так добре чує, що помічає мишку навіть під снігом.',
    card_hedgehog: 'Їжак', card_hedgehog_fact: 'Узимку їжак спить у гнізді з опалого листя.',
    card_squirrel: 'Білка', card_squirrel_fact: 'Білка ховає горіхи в землю, а із забутих виростають нові деревця.',
    card_woodpecker: 'Дятел великий строкатий', card_woodpecker_fact: 'Навесні дятел дуже швидко барабанить дзьобом по дереву.',
    card_bustard: 'Дрохва', card_bustard_fact: 'Один із найважчих птахів, що вміють літати: до 18 кілограмів!',
    card_hare: 'Заєць-русак', card_hare_fact: 'Зайченята народжуються вже в хутрі й майже одразу можуть бігати.',
    card_jerboa: 'Тушканчик великий', card_jerboa_fact: 'Задні лапки в кілька разів довші за передні, тож тушканчик пересувається стрибками.',
    card_marmot: 'Бабак степовий', card_marmot_fact: 'Бабак-вартовий подає сигнал тривоги, щоб попередити всю родину.',
    card_skylark: 'Жайворонок польовий', card_skylark_fact: 'Співає, зависнувши високо в небі — на висоті 50–100 метрів!',
    card_souslik: 'Ховрах крапчастий', card_souslik_fact: 'Усю зиму ховрах спить у своїй норі.',
    p_fix: 'Закріпити рівень', p_fix_note: 'Авто — гра сама підбирає рівень за відповідями дитини.',
    p_time: 'Час гри за 7 днів', p_total: 'Усього', p_min: '{n} хв',
    p_hard: 'Пʼять найважчих прикладів', p_hard_none: 'Поки немає прикладів із помилками.',
    p_helps: 'Помічники за тиждень', p_hint: 'Підказка',
    p_pack: 'логіка', p_pack_ready: 'є', p_pack_loading: 'вантажиться', p_pack_absent: 'ще немає',
    p_wd0: 'Нд', p_wd1: 'Пн', p_wd2: 'Вт', p_wd3: 'Ср', p_wd4: 'Чт', p_wd5: 'Пт', p_wd6: 'Сб',
    p_quality: 'Якість графіки', q0: 'Проста', q1: 'Середня', q2: 'Висока',
    p_music: 'Музика', p_sfx: 'Звуки', p_voice: 'Голос', p_reset: 'Скинути прогрес', p_reset_sure: 'Точно скинути? Натисни ще раз.',
    // --- the save as a code (PLAY-16): read by the grown-ups only, never spoken
    p_code: 'Перенести гру', p_code_note: 'Код — це вся гра дитини без налаштувань пристрою. Скопіюй його тут і встав на іншому пристрої.',
    p_code_copy: 'Скопіювати код', p_code_copied: 'Код скопійовано.', p_code_select: 'Виділи код у полі й скопіюй його.',
    p_code_paste: 'Вставити код', p_code_load: 'Завантажити', p_code_sure: 'Замінити гру на цьому пристрої? Натисни ще раз.', p_code_back: 'Назад',
    p_code_empty: 'Спочатку встав код у поле.', p_code_foreign: 'Це не код цієї гри.', p_code_damaged: 'Код пошкоджено. Скопіюй його ще раз, повністю.',
    p_code_nosave: 'У цьому коді немає збереження гри.', p_code_oldgame: 'Це код зі старої гри: гра почалася спочатку, його не завантажити.', p_code_toolong: 'Це не код цієї гри: він задовгий.', p_code_restore: 'Повернути попередню гру', p_code_restore_sure: 'Повернути гру, що була до коду? Натисни ще раз.',
    p_code_unpack: 'Цей браузер не може прочитати стиснений код. Онови браузер або скопіюй код на старому пристрої в новішому браузері.', p_code_storage: 'Браузер не дав записати гру. Звільни місце й спробуй ще раз.',
    // --- the shop and the fitting room (PLAY-04, PLAY-05): a screen of the book
    shop: 'Лавка', shop_done: 'Готово', shop_buy: 'Купити за {n} ⭐', shop_short: 'ще {n} ⭐',
    shop_find: 'Знайдеш, коли відновиш Кристал Світла', shop_niche: 'Лежить у ніші біля водоспаду фей', shop_fireflies: 'Подарунок світлячків біля дерева з рисунка', shop_achieve: 'за досягнення', shop_rare: 'рідкісна річ',
    shop_hi: 'Це чарівна лавка{, name}! Торкнись речі, і вона одразу на тобі.',
    shop_more: 'Ще трішки зірочок, і ця річ буде твоя!',
    shop_bought: 'Тепер це твоє назавжди!',
    shop_deal: 'Сьогодні в лавці знижка! Подивись, що позначено стрічкою.',
    // --- the potions and the compass (src/game/supplies.ts): the cat when one is drunk; the names of the buttons (not spoken)
    sup_speed: 'Ух, які швидкі ніжки! Біжімо!', sup_jump: 'Тепер ти стрибаєш вище за грибочки!',
    sup_glow: 'Ти сяєш! Поглянь, що мерехтить поруч.', sup_tiny: 'Ой, яка ти крихітна!', sup_giant: 'Ого, яка ти велика!',
    sup_compass: 'Стрілка покаже, де загадкова зірка.', sup_all_found: 'Усі загадкові зірки вже знайдені!',
    supn_speed: 'Зілля швидкості', supn_jump: 'Зілля стрибучості', supn_glow: 'Зілля сяйва', supn_funny: 'Смішне зілля', supn_compass: 'Компас', supn_rainbow: 'Зілля веселки', supn_bubbles: 'Зілля бульбашок', supn_firefly: 'Зілля світлячків', supn_light: 'Зілля легкості', supn_cloud: 'Хмаринкове зілля', supn_owl: 'Совеня-підказник', supn_abacus: 'Чарівна рахівниця',
    shop_stock: 'є {n}',
    // --- the device cannot run the game / the game could not load (TECH-07, TECH-08): for the grown-ups, text only
    no_webgl: 'Цей браузер не вміє показувати тривимірний світ гри. Оновіть браузер до нової версії або відкрийте гру в іншому браузері.',
    load_failed: 'Не вдалося завантажити гру. Перевірте інтернет і спробуйте ще раз.', retry: 'Спробувати ще раз',
    gpu_lost: 'Тривимірний світ гри перестав показуватися. Прогрес збережено: перезавантажте гру.', reload: 'Перезавантажити',
    // --- the clips of the old game (VOICE-07, tools/import_old_voice.py): its text letter for letter, the plain apostrophe kept
    praise_0: 'Молодець!', praise_1: 'Чудово!', praise_3: 'Супер!', praise_4: 'Правильно!', praise_5: 'Ура! Вірно!', praise_6: 'Ти розумниця!',
    praise_7: 'Клас! Ти молодчинка!', try_0: 'Майже! Спробуй ще раз.', try_1: 'Ой, не зовсім. Ще раз!', try_2: 'Подумай ще трішки.',
    tap_1: 'Один', tap_2: 'Два', tap_3: 'Три', tap_4: 'Чотири', tap_5: "П'ять", tap_6: 'Шість', tap_7: 'Сім', tap_8: 'Вісім', tap_9: "Дев'ять", tap_10: 'Десять',
    tap_11: 'Одинадцять', tap_12: 'Дванадцять', tap_13: 'Тринадцять', tap_14: 'Чотирнадцять', tap_15: "П'ятнадцять", tap_16: 'Шістнадцять', tap_17: 'Сімнадцять', tap_18: 'Вісімнадцять', tap_19: "Дев'ятнадцять", tap_20: 'Двадцять',
    // --- the achievements (PLAY-08, e4-texts.md §1): text only, the cat's lines come with their clips
    ach_title: 'Нове досягнення!', ach_book: 'Мої досягнення', ach_locked: 'Ще попереду',
    ach_first_shard_t: 'Перша частинка', ach_first_shard_d: 'Поверни першу частинку скарбу.',
    ach_secret_chest_t: 'Шукачка скарбів', ach_secret_chest_d: 'Відкрий таємну скриню.',
    ach_all_world_stars_t: 'Усі зірочки', ach_all_world_stars_d: 'Збери всі зірочки, що лежать у світі.',
    ach_first_artifact_t: 'Перший скарб', ach_first_artifact_d: 'Збери цілий артефакт.',
    ach_three_secrets_t: 'Хранителька таємниць', ach_three_secrets_d: 'Знайди три таємниці.',
    ach_first_task_t: 'Перший крок', ach_first_task_d: 'Розгадай перше завдання.',
    ach_try_again_t: 'Ще раз — і вийшло!', ach_try_again_d: 'Розгадай завдання після спроби, що не вдалася.',
    ach_all_skills_t: 'Усього потроху', ach_all_skills_d: 'Спробуй завдання кожного виду.',
    ach_fifty_tasks_t: 'Пʼятдесят завдань', ach_fifty_tasks_d: 'Розгадай пʼятдесят завдань.',
    ach_clean_ten_t: 'Десять поспіль', ach_clean_ten_d: 'Розгадай десять завдань поспіль з першої спроби.',
    ach_days_3_t: 'Три дні пригод', ach_days_3_d: 'Грай у три різні дні.',
    ach_days_5_t: 'Пʼять днів пригод', ach_days_5_d: 'Грай у пʼять різних днів.',
    ach_collector_t: 'Збирачка', ach_collector_d: 'Збери всі колекції одного світу.',
    ach_explorer_t: 'Дослідниця', ach_explorer_d: 'Досліди один світ повністю.',
    ach_tree_bloom_t: 'Дерево розквітло', ach_tree_bloom_d: 'Поверни світло всім пʼяти світам.',
    ach_lanterns_t: 'Свято ліхтариків', ach_lanterns_d: 'Запусти сім ліхтариків у небо на святі.',
    // --- the cat's lines of the achievements' scenes, of the pet found and chosen (PLAY-08, PLAY-09): spoken
    ach_first_shard: 'Перша частинка вдома! Магія вже повертається.',
    ach_secret_chest: 'Ти знайшла таємну скриню! Справжня дослідниця!',
    ach_all_world_stars: 'Усі зірочки цього світу в тебе! Яке гостре око!',
    ach_first_artifact: 'Перший скарб повернувся додому! Ти справжня Хранителька!',
    ach_three_secrets: 'Три таємниці! Ти помічаєш те, чого не бачать інші.',
    ach_first_task: 'Перше завдання розгадано! Пригода починається.',
    ach_try_again: 'Не вийшло одразу, а ти спробувала ще — і вийшло!',
    ach_all_skills: 'Ти спробувала все: і лічбу, і загадки! Молодчинка!',
    ach_fifty_tasks: 'Пʼятдесят завдань позаду! Ось це старання!',
    ach_clean_ten: 'Десять завдань поспіль з першої спроби! Неймовірно!',
    ach_days_3: 'Ми разом уже три дні! Мені з тобою весело.',
    ach_days_5: 'Пʼять днів пригод разом! Ти моя найкраща подружка.',
    ach_collector: 'Усі колекції світу в твоїй книзі! Ти справжня збирачка.',
    ach_explorer: 'Цілий світ досліджено! Ти справжня дослідниця.',
    ach_tree_bloom: 'Дерево розквітло!',
    ach_lanterns: 'Свято ліхтариків!',
    pet_found: 'Ой, оленятко! Тепер воно гулятиме з нами.',
    pet_chosen: 'Твій улюбленець іде з нами!',
    // --- the cat's lines of the break and of the welcome of a new day (PLAY-20, PLAY-21): spoken
    break_1: 'Ми сьогодні чудово погралися! Продовжимо завтра?',
    // the cat's words of the time of day (src/game/daytime-words.ts): once a night, once a morning
    cat_night_yawn: 'Вже зоряно… Може, продовжимо завтра?', cat_good_morning: 'Доброго ранку!',
    break_2: 'Мої лапки трохи втомилися. Може, відпочинемо до завтра?',
    break_3: 'Усе, що ми знайшли, збережеться. Продовжимо завтра?',
    break_4: 'Яка гарна пригода сьогодні! Час відпочити оченятам.',
    break_5: 'Світ зачекає на нас до завтра. Відпочинемо?',
    break_more_1: 'Гаразд! Ще трішки пограємо разом.',
    break_more_2: 'Добре, я з тобою! Куди підемо?',
    break_more_3: 'Чудово! Біжімо далі за іскорками.',
    break_bye_1: 'До завтра! Я чекатиму тебе тут.',
    break_bye_2: 'Відпочивай! Завтра на нас чекають нові дива.',
    hello_1: 'Привіт! Я так скучав за тобою!',
    hello_2: 'Ура, ти тут! Мур-р, починаємо пригоду!',
    hello_3: 'Вітаю, Хранителько! Світи на тебе чекають.',
    hello_4: 'Ось і ти! Мені стільки треба тобі показати!',
    hello_5: 'Мур! Як добре, що ти повернулася!',
    gift_star_1: 'А це тобі зірочка — подарунок на сьогодні!',
    gift_star_2: 'Мур! Зірочка для тебе — просто так!',
    // the mysterious stars (src/game/mystery-stars.ts)
    mystery_found: 'Загадкова зірка! Розвʼяжи — і вона твоя.', mystery_won: 'Зірка твоя! Аж три зірочки!',
    // the explorer's key (src/game/explore-lead.ts, PLAY-36): after the final, too little explored; the half; every point
    explore_more: 'Тут ще є таємниці! Дослідимо половину — і прокинеться нова арка.',
    explore_half: 'Половину досліджено! Нова арка прокидається.',
    explore_full: 'Ти дослідила весь світ! На Дереві засяє золота рамка.',
    // the two goals after the final while the next arch dozes (src/game/explore-goals.ts; EXPLORE_GOALS off till recorded)
    explore_where: 'Куди підемо далі?', explore_closer: 'Арка стала ближче!',
    goal_secret: 'Знайдімо таємне місце!', goal_piece: 'Знайдімо шматочок картини!', goal_find: 'Пошукаймо ще одну знахідку!', goal_star: 'Пошукаймо загадкову зірку!',
    collect_first: 'Ой, знахідка для колекції! Шукай таких ще.', collect_set: 'Колекцію зібрано! Ще пʼять зірочок!',
    satchel_got: 'Тепер у тебе є рюкзак для улюбленої знахідки!',
    // the flight on bought wings (src/game/flight-wings.ts; the customer's words of 2026-12-07): the cat's two words, once each
    fly_hint: 'Тримай кнопку — і злетиш!', fly_higher: 'Вище піднімуть крила цього світу!', drop_first: 'Нагорі теж бувають скарби!',
    satchel_t: 'Рюкзак', satchel_on: 'На рюкзаку — {name}', satchel_pick: 'Обери знахідку для рюкзака', satchel_off: 'Зняти рюкзак',
    // PLAY-26: the cauldron by the Great Tree and the find of the day of a world
    cauldron_hi: 'Це чарівний казан! Поклади в нього знахідки за рецептом.', board_hi: 'Це чарівна дошка! Обери, що потренуємо.', board_advice: 'Сьогодні я б порадив ось це. Спробуєш?', board_homework: 'Домашку зроблено! Я тобою пишаюся.', board_streak: 'Ти займаєшся вже кілька днів поспіль! Це тобі для дому на галявині.', board_gift: 'Подарунок для дому', board_gift_text: '{part} — тепер у твоїх деталях на галявині.', board_done: 'Чудове тренування! Так тримати!', board_again: 'Ти знову тут! Тренуємося щодня — це сила!', board_pick: 'Молодець! Обери знахідку собі!', board_picture: 'Малюнок на дошці готовий! Ось тобі зоряний пил!', cauldron_board: 'Бракує знахідки? На чарівній дошці можна її заробити!', cauldron_more: 'Ще трішки знахідок — і вийде зілля.',
    cauldron_done: 'Зілля готове! Воно вже серед твоїх зілль унизу.', wings_where: 'Таке зілля варять у чарівному казані біля Великого Дерева. Рецепт є в книжці!', daily_find: 'Ой, нова знахідка дня!',
    // PLAY-40: the finds grown again, the shop's finds, a resident's finds for a game again
    regrow_hi: 'Дивись, тут знову дещо виросло! Пошукаймо?', npc_finds: 'А ще ось тобі знахідка!',
    // PLAY-41: the rarity of the finds - the special find of the day, a rare find for a harder example, the strong recipes, the dew drop
    special_hi: 'Ого, тут особлива знахідка — вона сяє! Візьмімо її!', special_got: 'Особлива знахідка! Таку не щодня знайдеш!',
    special_where: 'Сьогодні в одному зі світів сяє особлива знахідка. Бачиш, яка арка іскриться?', npc_rare: 'А за складне — рідкісна знахідка!',
    cauldron_three: 'Сильне зілля — аж три пляшечки одразу!', cauldron_dew: 'Краплинка роси замінить будь-яку знахідку, крім особливої!',
    board_dew: 'Три різні теми! Ось тобі краплинка роси з Дерева!',
    collect_clover: 'Конюшина-четвірка', collect_fernflower: 'Цвіт папороті', collect_pearl: 'Перлина', collect_goldcandy: 'Золота цукерка', collect_kite: 'Повітряний змій', collect_dew: 'Краплинка роси', collect_amber: 'Бурштин', collect_specials: 'Особливі знахідки',
    shop_finds_hi: 'Тут можна купити знахідки, які ти вже колись знаходила!', shop_finds_limit: 'На сьогодні досить! Завтра будуть ще.',
    shop_finds: 'Знахідки', shop_finds_left: 'сьогодні ще {n}',
    // --- the trades of the characters (PLAY-28, src/ui/trade.ts)
    trade_hi: 'Можна обміняти знахідки на подарунок!', trade_done: 'Обмін вдався! Подарунок твій.',
    trade_rare: 'Три звичайні знахідки — на одну рідкісну!',
    dare_yes: 'Так!', dare_no: 'Іншим разом',
    // --- the gifts of tasks for «Моя галявина» (PLAY-65, src/game/gift-card.ts): the pieces of the worlds and the seeds; not spoken
    part_wall_lilac: 'Бузкова стіна', part_wall_window_lilac: 'Бузкове вікно', part_fence_rose: 'Рожевий паркан', part_path_lilac: 'Бузкова доріжка',
    part_wall_leaf: 'Зелена стіна', part_fence_moss: 'Салатовий паркан', part_path_gold: 'Золота доріжка', part_floor_gold: 'Золота підлога',
    part_wall_window_sky: 'Блакитне вікно', part_fence_sky: 'Блакитний паркан', part_path_sky: 'Блакитна доріжка', part_floor_sky: 'Блакитна підлога',
    part_wall_petal: 'Світло-рожева стіна', part_wall_window_petal: 'Світло-рожеве вікно', part_fence_lilac: 'Бузковий паркан', part_path_rose: 'Рожева доріжка',
    // the gifts of the seasons (src/game/build/season-gifts.ts) and their card's title (src/game/season-gift-card.ts); not spoken
    part_snowman: 'Сніговик', part_sled: 'Санчата', part_icelamp: 'Крижаний ліхтарик', part_sugarflake: 'Цукрова сніжинка', part_birdtable: 'Годівничка',
    part_pysanka: 'Писанка', part_snowdrops: 'Підсніжники', part_pond: 'Ставочок', part_lollyflowers: 'Льодяникові квіти', part_starlinghouse: 'Шпаківня',
    part_wreath: 'Купальський вінок', part_berrybasket: 'Кошик ягід', part_bigshell: 'Велика мушля', part_sheaf: 'Сніп', part_kite: 'Повітряний змій',
    part_leafpile: 'Купка листя', part_bigacorn: 'Великий жолудь', part_anchor: 'Якір', part_fairscales: 'Ярмаркові ваги', part_storknest: 'Лелече гніздо',
    season_gift: 'Подарунок для галявини!',
    part_wall_gold: 'Золота стіна', part_wall_window_gold: 'Золоте вікно', part_fence_gold: 'Золотий паркан', part_floor_lilac: 'Бузкова підлога',
    part_bench_lilac: 'Бузкова лавочка', part_bench_moss: 'Салатова лавочка', part_bench_sky: 'Блакитна лавочка', part_bench_petal: 'Світло-рожева лавочка', part_bench_gold: 'Золота лавочка',
    part_pethouse_rose: 'Рожевий будиночок', part_pethouse_gold: 'Золотий будиночок', part_pethouse_sky: 'Блакитний будиночок', part_pethouse_petal: 'Світло-рожевий будиночок', part_pethouse_lilac: 'Бузковий будиночок',
    gift_kit: '{x} ×{n}',
    seed_carrot: 'Насіння моркви', seed_pumpkin: 'Насіння гарбуза', seed_sunflower: 'Насіння соняшника', seed_strawberry: 'Насіння полуниці',
    part_rosearch: 'Арка з троянд', part_belllamp: 'Ліхтарик-дзвіночок', part_logwall: 'Стіна з колод', part_stump: 'Пеньок-табурет', part_shellfence: 'Паркан з мушель',
    part_coralbed: 'Коралова клумба', part_gingerwall: 'Пряникова стіна', part_candylamp: 'Льодяниковий ліхтар', part_cloudstep: 'Хмаринкова сходинка', part_vane: 'Флюгер', part_starwindow: 'Зіркове вікно', part_clock: 'Чарівний годинник', part_chandelier: 'Кришталева люстра', part_pen: 'Вольєр', part_domino: 'Доміно',
    part_trailcam: 'Фотопастка', part_burrow: 'Нірка ховраха', part_reeds: 'Очерет із жабкою', part_cactus: 'Кактус', part_floe: 'Крижина з пінгвінятком',
    part_wheelbarrow: 'Тачка', part_waterbarrel: 'Бочка для дощу', part_haystack: 'Копиця сіна', part_scarecrow: 'Опудало', part_well: 'Колодязь',
    part_beehive: 'Вулик', part_coop: 'Курник', part_windmill: 'Млин', part_bridge: 'Місток', part_stumphouse: 'Пеньок-хатинка', part_pier: 'Причал',
    part_eclairbench: 'Лавка-еклер', part_cloudswing: 'Гойдалка-хмаринка',
    seed_raspberry: 'Насіння малини', seed_blueberry: 'Насіння чорниці', seed_watermelon: 'Насіння кавуна', seed_cottoncandy: 'Насіння цукрової вати', seed_starflower: 'Насіння зоряної квітки',
    talk_play: 'Грати', talk_trade: 'Обмін', talk_bye: 'Бувай', trade_go: 'Обміняти', trade_later: 'Не зараз',
    trade_have: 'у тебе {n}', trade_left: 'залишиться {n}', trade_short: 'ще {n}', shop_trade: 'від жителя', shop_trade_get: 'Подарунок жителя — за обмін знахідками',
    // the names under the pictures of a trade's card (src/ui/trade.ts, the customer's «подписи», 2026-12-15): a find as "one|many",
    // a thing and a potion by one name; written, never said
    find_butterfly: 'Метелик|Метелики', find_acorn: 'Жолудь|Жолуді', find_mushroom: 'Грибочок|Грибочки', find_feather: 'Пірʼїнка|Пірʼїнки',
    find_treefeather: 'Золоте перо Древа|Золоті пера Древа', find_cone: 'Шишка|Шишки', find_berry: 'Чорниця|Чорниці', find_shell: 'Мушля|Мушлі',
    find_coral: 'Корал|Коралі', find_lollipop: 'Льодяник|Льодяники', find_marmalade: 'Мармеладка|Мармеладки', find_cloudlet: 'Хмаринка|Хмаринки',
    find_balloon: 'Повітряна кулька|Повітряні кульки', find_pebble: 'Камінчик|Камінчики', find_eggshell: 'Шкаралупка|Шкаралупки',
    find_fairyflower: 'Феїна квітка|Феїні квітки', find_wildberry: 'Суничка|Сунички', find_seaberry: 'Морська ягода|Морські ягоди',
    find_sugarflower: 'Цукрова квітка|Цукрові квітки', find_cloudpeach: 'Хмарний персик|Хмарні персики', find_stars: 'Зірочки',
    gift_fairy_flower_clip: 'Заколка-квітка', gift_acorn_cap: 'Шапочка-жолудь', gift_feather_crown: 'Корона з пірʼя', gift_fawn_leaf_bow: 'Бантик для оленяти',
    'gift_cut-vyshyvanka': 'Сукня-вишиванка', 'gift_hair-buns': 'Зачіска з пучечками', gift_mushroom_hat: 'Капелюшок-мухомор',
    gift_owlet_leaf_scarf: 'Шарфик для совеняти', gift_owlet_berry_beret: 'Берет для совеняти', gift_shell_tiara: 'Тіара з мушель',
    gift_bulchik_coral_necklace: 'Коралове намисто', gift_wand_seaberry: 'Паличка з морською ягодою', gift_sugar_wreath: 'Цукровий віночок',
    gift_wand_cloudpeach: 'Паличка з хмарним персиком', gift_wings_leaf: 'Листяні крила', gift_wings_fin: 'Плавцеві крила',
    gift_wings_caramel: 'Карамельні крила', gift_wings_cloud: 'Хмарні крила',
    brew_firefly: 'Зілля світлячків', brew_bubbles: 'Зілля бульбашок', brew_light: 'Зілля легкості', brew_cloud: 'Хмарне зілля',
    shop_parents_get: 'Подарунок мами й тата', shop_from_fairy: 'Феї', shop_from_forest: 'Ліс', shop_from_sea: 'Море', shop_from_sweet: 'Солодка', shop_from_sky: 'Небо', shop_from_all: 'Усі світи',
    shop_lips: 'Помада', shop_shadow: 'Тіні', shop_blush: 'Рум’яна', shop_powder: 'Пудра', shop_wash: 'Умитися',
    shop_scent_rose: 'Троянда', shop_scent_berry: 'Ягідки', shop_scent_sea: 'Море', shop_scent_candy: 'Цукерки',
    shop_world_all: 'Подарунок за всі п’ять світів', shop_dad_get: 'Подарунок тата',
    // PLAY-27: the pet's treat and its trick learnt; PLAY-26: the rainbow drunk
    pet_treat: 'Ням-ням! Як смачно!', pet_trick: 'Дивись, твій улюбленець навчився новому!', sup_rainbow: 'Ого, за тобою біжить веселка!',
    // part C2 of the cauldron: the star dust's first, the four potions of the worlds drunk, a place a potion opens
    stardust_first: 'Зоряний пил! Він знадобиться в котлі.', sup_bubbles: 'Ти в бульбашці! Тепер можна спливти вгору.',
    sup_firefly: 'Світлячки з тобою! Тепер видно навіть у темній норі.', sup_light: 'Ти легенька, як пір\'їнка! Стрибни якнайвище!',
    sup_cloud: 'Хмаринки стеляться доріжкою! Іди по них.', potion_place: 'Тут допоможе чарівне зілля з котла.',
    // the hint remembered as the world of its potion opens (the customer, 2026-11-29: «Оставить намёки»)
    collect_all: 'І остання знахідка! Усі колекції світу зібрано!',
    book_collect_t: 'Колекції', book_collect: 'Колекції цього світу: {n} з {of}', book_collect_none: 'У цьому світі колекцій немає.',
    // the second page of the tab of the collections: the recipes of the cauldron, brewed in colour (the customer's word of 2026-11-28)
    book_recipes_t: 'Рецепти', book_recipes: 'Зварено зілля: {n} з {of}', book_promise: 'Обіцянка: {who} чекає',
    // the second page of the shelf (PLAY-54, src/game/changes.ts): what she changed in the worlds - a caption a thing, chg_<key>_<value>
    chg_title: 'Що змінилось у світах', chg_count: 'Змін у світах: {n}', chg_none: 'Тут з\'явиться те, що ти змінила у світах.',
    chg_burrow_lit: 'Нора під деревом Мудрени світиться', chg_sign_star: 'Вивіска із зірочкою на будиночку Імбиря',
    chg_sign_heart: 'Вивіска із сердечком на будиночку Імбиря', chg_scales: 'Терези Тягучки стоять рівно, як ти їх склала',
    chg_letter_delivered: 'Листів Цвіріньки доставлено: {n}',
    chg_flowerbed: 'Клумба біля альтанки цвіте',
    chg_drawing_found: 'Рисунок фей: дерево з двома стовбурами, біля коріння два грибочки з одного боку',
    chg_drawing_tree: 'Ти знайшла дерево з рисунка фей',
    chg_ribbon_mushrooms: 'Лисичка знайшла стрічку між грибами біля дерева з рисунка',
    chg_ribbon_hollow: 'Лисичка знайшла стрічку в дуплі дерева з рисунка',
    chg_niche_half: 'Половинка ключика від ніші біля водоспаду',
    chg_niche_both: 'Обидві половинки ключика: ніша біля водоспаду чекає',
    chg_niche_open: 'Ніша біля водоспаду відчинена ключиком',
    chg_castle_door_open: 'Круглі дверцята замку відчинені', chg_castle_door_lit: 'На замку горять ліхтарики',
    chg_firefly_got: 'Світлячки подарували тобі паличку',
    chg_firefly_all: 'Паличка світлячків показала всі три таємні знаки',
    chg_stones_sung: 'Камені співають',
    chg_tree_bloomed: 'Велике Дерево розквітло',
    chg_dance: 'Желейка танцює твій танець',
    chg_hide_played: 'Ти знайшла Імбиря у хованках',
    chg_figure_matched: 'Ти склала картинку на фігурці Пастили',
    chg_echo_played: 'Ти повторила пісеньку Булька',
    chg_voyage: 'Панцир уперше поплавав',
    chg_owlet_hide_played: 'Ти знайшла совеня у хованках',
    chg_sprout_brook: 'Паросток Шустрика ти пересадила до струмка', chg_sprout_edge: 'Паросток Шустрика ти пересадила на край гаю',
    chg_sprout_ash: 'Паросток Шустрика ти пересадила біля Ясеня', chg_saplings: 'Горішки Шустрика стали деревцями',
    chg_sprouts_tour: 'Шустрик показав Колючці ваш ліс',
    chg_sapling_acorn: 'Ти посадила жолудь Шустрячки в степу', chg_sapling_young: 'Жолудь Шустрячки виріс у деревце',
    chg_camera: 'Ти поставила фотопастку в заповіднику',
    chg_sapling_shade: 'Дубок Шустрячки дає тінь — вона живе під ним',
    chg_ledge_shown: 'Ти показала Вітерцю прапорець на уступі',
    chg_flight_flown: 'Громихало вперше перелетів на хмаринку — ти допомогла',
    chg_postcard: 'Цвірінька отримала свій перший лист — від тебе',
    chg_caterpillar_pond: 'Гусінь на гілочці біля ставка', chg_caterpillar_gazebo: 'Гусінь на гілочці біля альтанки',
    chg_cocoon_pond: 'На гілочці біля ставка — лялечка', chg_cocoon_gazebo: 'На гілочці біля альтанки — лялечка',
    chg_butterfly_flown: 'Пʼятий метелик сів єдинорогу на ніс',
    chg_fence: 'У паркані Імбира — твої віконця',
    // the wings of the worlds (src/game/world-wings.ts), not spoken
    chg_wings_leaf: 'Листяні крила від Ясена — твої', chg_wings_fin: 'Плавцеві крила від Іскорки — твої',
    chg_wings_caramel: 'Карамельні крила від Тягучки — твої', chg_wings_cloud: 'Хмаринкові крила від Мерехтія — твої',
    chg_crown_stump: 'Корона королеви на пеньку — а сама вона сховалася', chg_crown_horns: 'Корона покаталася на рогах оленя — а королева сховалася',
    potion_give: 'Віддати',
    // the garden by the Tree (part C3): the count of a ripe bed she stands by, a picture with its count - no task
    garden_count: '{fruit} На кущі {of}, зібрала {n} — ще {left}',
    // the building (src/game/build/mode.ts): a kind past the field's limit not put - why (not spoken)
    build_kinds_full: 'На ділянці вже {n} різні деталі. Прибери якусь, щоб поставити нову.', build_gift_hint: 'Цей подарунок — за прохання «{st}». Його видно на Карті року.',
    // the building's buttons, their titles (src/game/build/mode.ts; not spoken)
    build_turn: 'Повернути деталь', build_undo: 'Скасувати', build_house: 'Дім', build_garden: 'Город', build_yard: 'Двір', build_year: 'Рік', build_winter: 'Зима', build_spring: 'Весна', build_summer: 'Літо', build_autumn: 'Осінь',
    // --- the picture of a world from its pieces (PLAY-29, src/ui/picture.ts)
    book_card: 'Листівка світу', book_card_prev: 'Попередня листівка', book_card_next: 'Наступна листівка',
    book_pic_t: 'Картинки', book_pic: 'Шматочки картинки: {n} з {of}', book_pic_done: 'Картинку складено! Торкнись, щоб вона ожила.',
    book_pic_none: 'У цьому світі картинки немає.', piece_first: 'Ой, шматочок картинки! Знайдемо решту?', picture_done: 'Картинку складено! Дивись, вона ожила!',
    // the easel of a world (PLAY-29, src/game/easel.ts): the pieces of its picture are found in the world, set on it by her
    easel_hi: 'Тут картинка без шматочків. Пошукаємо їх у світі?', easel_some: 'Ти знайшла шматочки! Постав їх на місце.',
    collect_butterfly: 'Метелики', collect_acorn: 'Жолуді', collect_mushroom: 'Грибочки', collect_feather: 'Пірʼїнки', collect_treefeather: 'Пірʼя Древа', collect_cone: 'Шишки', collect_berry: 'Чорниці', collect_shell: 'Мушлі', collect_coral: 'Коралі', collect_lollipop: 'Льодяники', collect_marmalade: 'Мармеладки', collect_cloudlet: 'Хмаринки', collect_balloon: 'Повітряні кульки', collect_pebble: 'Камінчики', collect_eggshell: 'Шкаралупки',
    mystery_wait: 'Зірка почекає тебе тут.', mystery_day: 'Сьогодні у світі зʼявилися нові загадкові зірки!', mystery_open: 'Зірка', easel_open: 'Картина',
    left_new_world: 'Тут живуть нові друзі. Ходімо познайомимося!',
    left_mid_chain: 'Наш друг чекає на тебе. Біжімо за іскорками!',
    left_between: 'Одному другові ми вже допомогли. Хто наступний?',
    left_before_final: 'Усі частинки вже в нас! Залишилось скласти скарб.',
    left_after_artifact: 'Наш скарб сяє! Великому Дереву вже краще.',
    // --- the profile in the book (PLAY-07, PLAY-09; e4-texts.md §4): the magic shelf, the secrets, the pets. Text only:
    shelf_title: 'Чарівна полиця', shelf_found: 'Сяє на полиці', shelf_parts: '{n} з {of} {parts}',
    shelf_first: 'Це наша чарівна полиця. Тут засяють усі пʼять скарбів!',
    art_1: 'Кристал світла', art_2: 'Смарагд мудрості', art_3: 'Перлина глибин', art_4: 'Рубін радості', art_5: 'Зірка часу',
    parts_1: 'уламків',
    shelf_wait_1: 'Чекає на тебе в Королівстві фей', shelf_wait_2: 'Чекає на тебе в Зачарованому лісі',
    shelf_wait_3: 'Чекає на тебе в Підводному королівстві', shelf_wait_4: 'Чекає на тебе в Солодкій країні',
    shelf_wait_5: 'Чекає на тебе на Небесних островах',
    book_explored: 'Досліджено:',
    book_secrets_t: 'Таємниці', book_secrets: 'Таємниці цього світу: {n} з {of}', book_count: '{n} з {of}',
    book_scenes_t: 'Кадри', book_pets: 'Мої улюбленці', book_pet_pick: 'Торкнись улюбленця, і він піде з тобою.', book_pet_none: 'Улюбленці ще чекають на тебе.',
    book_no_pet: 'Без улюбленця', pet_fawn: 'Оленятко', pet_owlet: 'Совеня', pet_bulchik: 'Бульчик', pet_zheleyka: 'Желейка', pet_pushok: 'Пушок', pet_khovrashok: 'Ховрашок',
    // --- the four ready looks of the start screen (PLAY-06, src/game/looks.ts); not spoken
    looks: 'Образ', look_fairy: 'Фея', look_princess: 'Принцеса', look_elf: 'Ельфійка', look_witch: 'Чарівниця',
    // --- the cat's offer of a break (PLAY-20, src/ui/session.ts): its ten lines are spoken (with the batch 2 of the
    // cat's lines above); the buttons and the parents' rows here
    break_yes: 'До завтра 🌙', break_no: 'Ще пограю ▶',
    p_day: 'Час доби', p_day_hint: 'Ранок, вечір і ніч у світах — за годинником пристрою. «Завжди день» — світи завжди денні.', day_clock: 'Як на годиннику', day_always: 'Завжди день',
    // the view of the worlds (WORLD-31, the customer's «(б)» of 2026-12-11): the free pass, the time of day, the season
    p_worlds: 'Світи', p_season: 'Пора року', p_season_hint: 'Зима, весна й осінь у світах — за календарем пристрою. «Завжди літо» — світи завжди літні.', season_clock: 'Як у календарі', season_summer: 'Завжди літо',
    p_break: 'Перерва в грі', p_break_hint: 'Через цей час кіт запропонує продовжити завтра — після завдання, не посеред нього. Дитина може відмовитися; тоді кіт нагадає не раніше ніж за 10 хвилин.',
    br10: '10 хв', br15: '15 хв', br20: '20 хв', br30: '30 хв', br_off: 'Вимкнено', gift_caption: 'Подарунок дня: +1 ⭐',
  },
} as const;
/** The shared table, exported for the parity unit test only; game code goes through `t` / `tf` / `voiceText`. */
export { S as STRINGS };
/** Intonations the recording pipeline knows; tools/gen_voice.py passes the name on as it is. */
export const VOICE_STYLES = ['warm', 'joy', 'calm'] as const;
export type VoiceStyle = (typeof VOICE_STYLES)[number];

/**
 * The keys every world's table has: the world's own text for a place of the shared screens (the start screen's
 * subtitle is the name of the world). Each world has its own; only the world played adds them (`addStrings`), so
 * they are not "one key in two tables". Never spoken.
 */
export const WORLD_OWN = ['subtitle'] as const;
type WorldOwnKey = (typeof WORLD_OWN)[number];
const own = (k: string) => (WORLD_OWN as readonly string[]).includes(k);
type WorldTable = Record<string, string> & Record<WorldOwnKey, string>;
/**
 * The texts of one world (ARCH-12), in src/worlds/<id>/strings.ts: its table in both languages (with every key of
 * `WORLD_OWN`) and its spoken lines.
 * Such a file holds only `import type` and `declare module` (tools/sync_phrases.mjs loads it in Node).
 */
export interface WorldStrings { id: string; table: { uk: WorldTable }; spoken: Record<string, VoiceStyle> }
/**
 * The texts of a part of Season 2 (src/s2/strings-<part>.ts, the plan of step 2, rule 2): a world's form without the
 * keys of `WORLD_OWN`, added by the same `addStrings` (src/main.ts) and typed through `WorldTables` the same way.
 * Its spoken lines are recorded with the rest: tools/parts.mjs finds the module by the words `satisfies PartStrings`
 * and tools/sync_phrases.mjs hands it to `recordingList`. Their clips are the core's.
 */
export interface PartStrings {
  id: string; table: { uk: Record<string, string> }; spoken: Record<string, VoiceStyle>;
  /**
   * A pack's lines said by a character of a world (WORLD-31, the pack of the seasons: a resident's request): key -> the
   * world and the character. Such a line is recorded in that character's voice alone, never the narrator's; the others
   * of a pack are the narrator's (`recordingList`, src/core/voice.ts `clipFor`).
   */
  cast?: Readonly<Record<string, { readonly world: string; readonly who: string }>>;
}
/** Each world's strings.ts adds itself: `declare module '../../ui/strings' { interface WorldTables { <id>: typeof strings } }`. */
export interface WorldTables {}
type WorldKey = { [W in keyof WorldTables]: keyof WorldTables[W]['table']['uk'] }[keyof WorldTables];
type WorldSpokenKey = { [W in keyof WorldTables]: keyof WorldTables[W]['spoken'] }[keyof WorldTables];
/** A key of the shared table or of any world's table. */
export type Key = keyof typeof S.uk | WorldOwnKey | WorldKey;
/** Whether `k` is a line of the shared table (the parents' report names the types of the tasks it has a line for). */
export const isSharedKey = (k: string): k is Key => k in S.uk;
/**
 * Every shared line the game speaks, with the intonation of its recording: joy for praise and the finale, warm for
 * requests and questions, calm for "watch closely". Interface-only strings are not listed; a world lists its own
 * lines in the `spoken` of its strings.ts.
 * These tables are the only source of voice/phrases.json (`npm run voice:sync`), and `SpokenKey` is the only key type
 * `voiceText` and the speaking code accept, so a line cannot be spoken without being listed for recording.
 * To make a string spoken, add `key: 'style'` here (or to the world's `spoken`) and run `npm run voice:sync`.
 */
const SPOKEN = {
  welcome_back: 'joy',
  // PLAY-08, PLAY-09, PLAY-07: the achievements' scenes, the pet, the shelf (batch 1 of stage 4)
  ach_first_shard: 'joy', ach_secret_chest: 'joy', ach_all_world_stars: 'joy', ach_first_artifact: 'joy', ach_three_secrets: 'joy', ach_first_task: 'joy', ach_try_again: 'joy', ach_all_skills: 'joy', ach_fifty_tasks: 'joy', ach_clean_ten: 'joy', ach_days_3: 'joy', ach_days_5: 'joy', ach_collector: 'joy', ach_explorer: 'joy', ach_tree_bloom: 'joy', ach_lanterns: 'joy',
  pet_found: 'joy', pet_chosen: 'warm', shelf_first: 'warm',
  // PLAY-20, PLAY-21: the break and the welcome of a new day (batch 2 of stage 4)
  cat_night_yawn: 'calm', cat_good_morning: 'joy', break_1: 'warm', break_2: 'calm', break_3: 'warm', break_4: 'calm', break_5: 'warm', break_more_1: 'warm', break_more_2: 'joy', break_more_3: 'joy', break_bye_1: 'warm', break_bye_2: 'warm',
  hello_1: 'joy', hello_2: 'joy', hello_3: 'warm', hello_4: 'joy', hello_5: 'joy', gift_star_1: 'joy', gift_star_2: 'joy', left_new_world: 'warm', left_mid_chain: 'warm', left_between: 'warm', left_before_final: 'joy', left_after_artifact: 'joy',
  npc_next: 'joy', npc_again: 'warm', npc_harder: 'warm', go_next: 'warm', need_net: 'warm',
  mystery_found: 'joy', mystery_won: 'joy', mystery_wait: 'warm', mystery_day: 'joy', explore_more: 'warm', explore_half: 'joy', explore_full: 'joy',
  explore_where: 'warm', explore_closer: 'joy', goal_secret: 'warm', goal_piece: 'joy', goal_find: 'joy', goal_star: 'joy',
  collect_first: 'joy', cauldron_hi: 'warm', board_hi: 'warm', board_advice: 'warm', board_homework: 'joy', board_streak: 'joy', board_done: 'joy', board_again: 'joy', board_pick: 'joy', board_picture: 'joy', cauldron_board: 'warm', cauldron_more: 'warm', cauldron_done: 'joy', wings_where: 'warm', daily_find: 'joy', regrow_hi: 'joy', npc_finds: 'joy', special_hi: 'joy', special_got: 'joy', special_where: 'warm', npc_rare: 'joy', cauldron_three: 'joy', cauldron_dew: 'warm', board_dew: 'joy', shop_finds_hi: 'warm', shop_finds_limit: 'warm', trade_hi: 'warm', trade_rare: 'warm', trade_done: 'joy', pet_treat: 'joy', pet_trick: 'joy', sup_rainbow: 'joy', stardust_first: 'joy', sup_bubbles: 'joy', sup_firefly: 'joy', sup_light: 'joy', sup_cloud: 'joy', potion_place: 'warm', collect_set: 'joy', satchel_got: 'joy', fly_hint: 'joy', fly_higher: 'warm', drop_first: 'joy', collect_all: 'joy', piece_first: 'joy', picture_done: 'joy', easel_hi: 'warm', easel_some: 'joy',
  h_count: 'warm', h_left: 'warm', h_compare: 'warm', h_pattern: 'warm', h_odd: 'warm', h_order: 'warm', h_sort: 'warm', h_simon: 'warm',
  h1_count: 'warm', h1_ten: 'warm', h2_ten: 'warm', h1_add: 'warm', h1_add_cross: 'warm', h2_add_cross: 'warm', h1_sub: 'warm',
  h1_sub_cross: 'warm', h2_sub_cross: 'warm', h2_compare: 'warm', h1_compare_num: 'warm', h2_compare_num: 'warm', h1_signs: 'warm',
  h2_signs: 'warm', h2_order: 'warm', h1_neighbors: 'warm', h2_neighbors: 'warm', h1_missing: 'warm', h1_missing_ten: 'warm',
  h1_tens: 'warm', h2_tens: 'warm', h1_add_tens: 'warm', h1_sub_tens: 'warm', h2_signs_tens: 'warm',
  h2_missing: 'warm', h1_house: 'warm', h2_house: 'warm', h2_pattern: 'warm', h1_pattern_grow: 'warm', h2_pattern_grow: 'warm',
  h1_pattern_two: 'warm', h2_pattern_two: 'warm', h1_simon: 'warm', h1_simon_long: 'warm', h1_odd_shape: 'warm', h1_odd_two: 'warm',
  h2_odd: 'warm', h_diff: 'warm', h1_diff: 'warm', h2_diff: 'warm', h_puzzle: 'warm', h1_puzzle: 'warm', h2_sort: 'warm', h1_sort_two: 'warm', h2_sort_two: 'warm', h3_show: 'warm',
  // LEARN-41, PLAY-63: the funny word problems
  t_riddle: 'warm', riddle_offer: 'joy',
  // who gives a task says one of these; its condition is read on the panel (the questions t_* are no longer said)
  task_go_1: 'warm', task_go_2: 'warm', task_go_3: 'warm',
  // LEARN-27: the hints of the tasks "in breadth"
  h1_sum3: 'warm', h1_chain: 'warm', h2_chain: 'warm', h1_exprs: 'warm', h2_exprs: 'warm', h1_gap: 'warm', h2_gap: 'warm',
  shop_hi: 'warm', shop_more: 'warm', shop_bought: 'joy', shop_deal: 'joy',
  sup_speed: 'joy', sup_jump: 'joy', sup_glow: 'joy', sup_tiny: 'joy', sup_giant: 'joy', sup_compass: 'warm', sup_all_found: 'warm',
  // recorded by the old game (voice/qa.json `from`): one word is allowed here, the clip exists
  praise_0: 'joy', praise_1: 'joy', praise_3: 'joy', praise_4: 'joy', praise_5: 'joy', praise_6: 'joy', praise_7: 'joy',
  try_0: 'warm', try_1: 'warm', try_2: 'warm', tap_1: 'warm', tap_2: 'warm', tap_3: 'warm', tap_4: 'warm', tap_5: 'warm', tap_6: 'warm',
  tap_7: 'warm', tap_8: 'warm', tap_9: 'warm', tap_10: 'warm', tap_11: 'warm', tap_12: 'warm', tap_13: 'warm', tap_14: 'warm', tap_15: 'warm',
  tap_16: 'warm', tap_17: 'warm', tap_18: 'warm', tap_19: 'warm', tap_20: 'warm',
} as const satisfies Partial<Record<keyof typeof S.uk, VoiceStyle>>;
/** A spoken line of the shared table or of any world. */
export type SpokenKey = keyof typeof SPOKEN | WorldSpokenKey;
export { SPOKEN };
/** The praise, "try again" and the numbers 1-20 as keys of the list: the game picks one of these, never builds a key of its own. */
export const PRAISE = ['praise_0', 'praise_1', 'praise_3', 'praise_4', 'praise_5', 'praise_6', 'praise_7'] as const satisfies readonly SpokenKey[];
export const TRY = ['try_0', 'try_1', 'try_2'] as const satisfies readonly SpokenKey[];
const TAPS = ['tap_1', 'tap_2', 'tap_3', 'tap_4', 'tap_5', 'tap_6', 'tap_7', 'tap_8', 'tap_9', 'tap_10', 'tap_11', 'tap_12', 'tap_13', 'tap_14', 'tap_15',
  'tap_16', 'tap_17', 'tap_18', 'tap_19', 'tap_20'] as const satisfies readonly SpokenKey[];
/** The recorded number `n` (1-20); null for any other: no clip, and the synthesizer must not take it. */
export const tapKey = (n: number): SpokenKey | null => (Number.isInteger(n) ? TAPS[n - 1] ?? null : null);

/** The shared table with every world's table added (`addStrings`): what `t`, `tf` and `voiceText` read. */
const TABLE: Record<Lang, Record<string, string>> = { uk: { ...S.uk } };
/** The worlds whose texts are in the table already: a world entered again adds nothing. */
const added = new Set<string>();
/**
 * Adds a world's texts (src/main.ts: the world played and the installation's, before the start screen; src/game/travel.ts:
 * a next world's, once its code is loaded). A key that already exists is an error: one key, one clip. The keys of
 * `WORLD_OWN` come only from the world `played`, and only one world is played. A world added before adds nothing.
 */
export function addStrings(w: WorldStrings | PartStrings, played: boolean): void {
  if (added.has(w.id)) return;
  const langs = Object.keys(TABLE) as Lang[];
  const taken = langs.flatMap((l) => Object.keys(w.table[l]))
    .filter((k) => (played || !own(k)) && Object.hasOwn(TABLE.uk, k));
  if (taken.length) throw new Error(`world "${w.id}": these strings already exist (one key, one clip): ${[...new Set(taken)].join(', ')}`);
  for (const l of langs) Object.assign(TABLE[l], Object.fromEntries(Object.entries(w.table[l]).filter(([k]) => played || !own(k))));
  added.add(w.id);
}
/**
 * A line as it is recorded: the name placeholder is cut out, so neither a clip nor a request to the voice service
 * ever carries a name. Any other placeholder cannot be recorded as one fixed clip and is an error.
 */
export function recordable(key: string, text: string): string {
  const out = text.replace(/\{, name\}/g, '');
  if (/[{}]/.test(out)) throw new Error(`spoken line "${key}" still has a placeholder after the name is cut out: ${out}`);
  return out;
}
/**
 * What is sent for recording: every spoken line in Ukrainian with its intonation and its speaker, the shared ones in
 * the order of `SPOKEN`, then each part's (`parts`: the modules of `PartStrings`, src/s2/strings-<part>.ts) and each
 * world's in the order given and of its `spoken`. A key two tables share is an error.
 *
 * The speaker is a character of a world's table "character - voice" (src/worlds/<id>/voices.ts, VOICE-10). Every
 * line is the narrator's under its own key, the name of its clip, which never changes. A line the table's `voiced`
 * gives to the characters is listed once more for every voice of a character that says it, as `<key>@<voice>`, with
 * the first such character of the table as its speaker. The whole game has at most eight voices - Ukrainian ones: the
 * English lines (Season 2: the book's Isabella, Pip's Zephyr, the sixth voice) are a list of their own,
 * src/s2/strings-en.ts `englishRows` -> voice/phrases-en.json, never a row of this one.
 *
 * The world of a line (TECH-09, R67): a line of the `spoken` of a world other than `first` - the world the installation
 * brings, DEFAULT_WORLD of src/worlds/index.ts - is that world's voice and carries the id of its world as a fourth
 * field, and so does each `<key>@<voice>` of it: its clips lie in `voice/<id>/` and tools/gen_voice.py names them
 * `<id>/<key>`. Every other row has three fields, as it always had, and its clip is the core's: the shared lines (also
 * in the voice of a character of any world, `npc_next@<voice>`), the parts' and the first world's.
 * A line of a pack brought apart from the installation (`packs`: the pack of the logic tasks, src/logic/strings-logic.ts,
 * LEARN-33) is listed after the worlds' and carries the id of its pack the same way: its clips lie in `voice/<id>/` and
 * come with the pack. It is the narrator's only - never listed again in the voice of a character.
 * The keys are one set for the whole game (R82): a key two tables share is an error, whichever worlds they are of.
 */
export type RecordingRow = [text: string, style: VoiceStyle, speaker: string] | [text: string, style: VoiceStyle, speaker: string, world: string];
export function recordingList(
  worlds: readonly WorldStrings[],
  casts: readonly { id: string; narrator: string; cast: Record<string, { emoji: string; voice: string; tells?: true }>; voiced: readonly string[]; only?: readonly string[] }[],
  first: string,
  parts: readonly PartStrings[] = [],
  packs: readonly PartStrings[] = [],
): Record<string, RecordingRow> {
  const list: Record<string, RecordingRow> = {};
  const keys = new Set(Object.keys(S.uk));
  const narrator = casts[0]?.narrator;
  if (!narrator) throw new Error('no table "character - voice" (src/worlds/<id>/voices.ts): nobody speaks the lines');
  const narratorVoice = casts[0].cast[narrator]?.voice;
  const voices = new Set<string>();
  for (const c of casts) {
    if (c.narrator !== narrator || c.cast[c.narrator]?.voice !== narratorVoice) {
      throw new Error(`the voices of world "${c.id}": every world has the narrator "${narrator}" with the voice ${narratorVoice}`);
    }
    for (const ch of Object.values(c.cast)) voices.add(ch.voice);
  }
  // the five Ukrainian voices, the prologue's storyteller (2026-12-12), mum and dad at home (2026-12-14); the English ones (src/s2/strings-en.ts) are never in a world's table
  if (voices.size > 8) throw new Error(`the game has ${voices.size} voices, at most 8 with the narrator's: ${[...voices].join(', ')}`);
  /** `world`: the id of the next world the lines are the voice of; none for the lines whose clips are the core's. */
  const add = (owner: string, uk: Record<string, string>, spoken: Record<string, VoiceStyle>, world?: string) => {
    for (const [k, style] of Object.entries(spoken)) {
      if (own(k)) throw new Error(`"${k}" of ${owner} is the world's own text of a shared screen (WORLD_OWN): never spoken`);
      if (typeof uk[k] !== 'string') throw new Error(`spoken line "${k}" of ${owner} has no Ukrainian text`);
      list[k] = world === undefined ? [recordable(k, uk[k]), style, narrator] : [recordable(k, uk[k]), style, narrator, world];
    }
  };
  add('the shared strings', S.uk, SPOKEN);
  // The parts: their texts join the shared table in the game (src/main.ts), so their lines are the core's too.
  for (const p of parts) {
    const twice = Object.keys(p.table.uk).filter((k) => keys.has(k));
    if (twice.length) throw new Error(`part "${p.id}": these strings already exist (one key, one clip): ${twice.join(', ')}`);
    for (const k of Object.keys(p.table.uk)) keys.add(k);
    add(`part "${p.id}"`, p.table.uk, p.spoken);
  }
  for (const w of worlds) {
    const twice = Object.keys(w.table.uk).filter((k) => !own(k) && keys.has(k));
    if (twice.length) throw new Error(`world "${w.id}": these strings already exist (one key, one clip): ${twice.join(', ')}`);
    for (const k of Object.keys(w.table.uk)) if (!own(k)) keys.add(k);
    add(`world "${w.id}"`, w.table.uk, w.spoken, w.id === first ? undefined : w.id);
  }
  // The packs brought apart from the installation (LEARN-33): a pack's lines are its own voice, as a next world's.
  const ofPack = new Map<string, string>();
  for (const p of packs) {
    if (worlds.some((w) => w.id === p.id)) throw new Error(`pack "${p.id}": a world has this name, and with it the folder of its clips (voice/${p.id}/)`);
    const twice = Object.keys(p.table.uk).filter((k) => keys.has(k));
    if (twice.length) throw new Error(`pack "${p.id}": these strings already exist (one key, one clip): ${twice.join(', ')}`);
    for (const k of Object.keys(p.table.uk)) keys.add(k);
    add(`pack "${p.id}"`, p.table.uk, p.spoken, p.id);
    for (const k of Object.keys(p.spoken)) ofPack.set(k, p.id);
  }
  // a pack's line of a character (`cast`): in that character's voice of its world alone
  const packCast = new Map<string, { voice: string; who: string; pack: string }>();
  for (const p of packs) {
    for (const [k, { world, who }] of Object.entries(p.cast ?? {})) {
      if (!Object.hasOwn(p.spoken, k)) throw new Error(`pack "${p.id}": "${k}" of its cast is no spoken line of it`);
      const voice = casts.find((c) => c.id === world)?.cast[who]?.voice;
      if (!voice) throw new Error(`pack "${p.id}": "${k}" is said by "${who}" of world "${world}", who has no voice there`);
      if (voice === narratorVoice) throw new Error(`pack "${p.id}": "${k}" - "${who}" speaks in the narrator's voice: no cast needed`);
      packCast.set(k, { voice, who, pack: p.id });
    }
  }
  // The lines said in a voice of their own: key -> voice -> the first character of a table with that voice.
  const voiced = new Map<string, Map<string, string>>();
  // The lines only the characters ever say (`only` of a table): the narrator's clip of the same key is not listed.
  const alone = new Set<string>();
  for (const c of casts) {
    const world = worlds.find((w) => w.id === c.id);
    if (!world) throw new Error(`the voices of world "${c.id}": there is no such world`);
    const lines = (rule: string) => {
      const ks = rule.endsWith('*') ? Object.keys(list).filter((k) => k.startsWith(rule.slice(0, -1))) : [rule];
      if (ks.length === 0 || !ks.every((k) => Object.hasOwn(list, k))) throw new Error(`the voices of world "${c.id}": "${rule}" is no spoken line`);
      return ks;
    };
    // `!<key>` takes a line back from the rules before it (a line of the prefix the narrator says).
    const not = new Set(c.voiced.filter((r) => r.startsWith('!')).flatMap((r) => lines(r.slice(1))));
    const ownOf = (who: string) => Object.keys(world.spoken).filter((s) => s.startsWith(`${who}_`));
    // a storyteller (`tells`, the prologue's) says only the lines of a pack given him by its `cast`: none of the world's
    const characters = Object.keys(c.cast).filter((who) => who !== c.narrator && !c.cast[who].tells);
    for (const rule of c.voiced.filter((r) => !r.startsWith('!'))) {
      const shared = rule === 'own' ? [] : lines(rule).filter((k) => !not.has(k));
      for (const who of characters) {
        for (const k of rule === 'own' ? ownOf(who) : shared) {
          const by = voiced.get(k) ?? new Map<string, string>();
          if (!by.has(c.cast[who].voice)) by.set(c.cast[who].voice, who);
          voiced.set(k, by);
        }
      }
    }
    // `only`: the same rules ('own', a key, a prefix with `*`); each line of it must be said in a voice of its own.
    for (const rule of c.only ?? []) {
      for (const k of rule === 'own' ? characters.flatMap(ownOf) : lines(rule)) {
        if (![...(voiced.get(k)?.keys() ?? [])].some((v) => v !== narratorVoice)) {
          throw new Error(`the voices of world "${c.id}": "${k}" of \`only\` is said in no voice of a character - it would have no clip at all`);
        }
        alone.add(k);
      }
    }
  }
  const out: Record<string, RecordingRow> = {};
  for (const [k, row] of Object.entries(list)) {
    const pc = packCast.get(k);
    if (pc) { out[`${k}@${pc.voice}`] = [row[0], row[1], pc.who, pc.pack]; continue; }
    if (!alone.has(k)) out[k] = row;
    // A line in the voice of a character belongs where the line itself does: the world's voice, or the core's.
    const world = row[3];
    // a pack's lines are the narrator's whoever gives the task (src/core/voice.ts `packClips`): a rule of a table
    // "character - voice" that takes one of them would record a clip the game never asks for
    if (ofPack.has(k) && [...(voiced.get(k)?.keys() ?? [])].some((v) => v !== narratorVoice)) {
      throw new Error(`pack "${ofPack.get(k)}": "${k}" is said in a voice of a character by a table "character - voice"; a pack's lines are the narrator's`);
    }
    for (const [voice, who] of voiced.get(k) ?? []) if (voice !== narratorVoice) out[`${k}@${voice}`] = world === undefined ? [row[0], row[1], who] : [row[0], row[1], who, world];
  }
  return out;
}
/**
 * The language of the game: Ukrainian (the customer 2026-12-08: «2 - русский - убираем» - the start screen has no language
 * buttons any more). A device that kept «ru» in `amw-lang` reads Ukrainian and has it written back, so the start watchdog
 * of index.html, which reads the same key, speaks Ukrainian too. The Russian texts stay in the table, unused, until they
 * are cleared in a step of their own.
 */
function savedLang(): Lang {
  try { if (localStorage.getItem('amw-lang') !== null && localStorage.getItem('amw-lang') !== 'uk') localStorage.setItem('amw-lang', 'uk'); } catch { /* none */ }
  return 'uk';
}
export let lang: Lang = savedLang();
export function setLang(l: Lang) { lang = l; try { localStorage.setItem('amw-lang', l); } catch { /* ignore */ } }
/** The child's name as she is addressed ("Оленко", "Софійко"); empty = lines simply drop it. Stored only in the local save. */
let childName = '';
export function setChildName(n: string) { childName = n.trim().slice(0, 20); }
const fill = (s: string) => s.replace(/\{, name\}/g, childName ? `, ${childName}` : '');
export const t = (k: Key) => fill(TABLE[lang][k]);
/** Voice lines are always spoken in Ukrainian. Only lines marked in `SPOKEN` (or a world's `spoken`) can be spoken. */
export const voiceText = (k: SpokenKey) => fill(TABLE.uk[k]);
/** Text with {n}-style variables. */
export const tf = (k: Key, vars: Record<string, string | number>) => t(k).replace(/\{(\w+)\}/g, (_, v) => String(vars[v] ?? ''));
