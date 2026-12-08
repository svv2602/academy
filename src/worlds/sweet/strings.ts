/**
 * The texts of the Sweet Land (./index.ts, WORLD-04/WORLD-12). The grey build's own: the world's subtitle, the button of
 * the arch to the Tree, the button of the lemonade fountain (a secret), the card of a ruby, the two places where a ruby
 * lies in the world, the subtitle on the way to the gingerbread house, the subtitles of the scales' questions, the
 * subtitles of the shape bridge (on the way, and the rule the miller names), and the characters' names (the Ukrainian
 * ones of the customer's decision 2026-11-18, question 6).
 *
 * The world's own lines (docs/worlds/world-4.md, the draft taken on 2026-11-18, "Принять всё") are listed in `spoken`
 * and recorded (./clips.json): the cat's under `sweet_*`, each character's under `<id>_*` (./voices.ts says who speaks
 * with which voice), as the sea's. Every one is said by the code (src/worlds/lines-used.test.ts): the characters' in
 * their conversations (./index.ts FRIENDS), the tasks' in the world (./house.ts, ./bridge.ts, ./scales.ts), the tour's,
 * the rubies', the land waking and the finale's (./index.ts), the secrets' (./secrets.ts). The draft's ids `f4_*` become `sweet_*` (the cat's) and `<id>_*` (a character's, the ids of
 * ./index.ts FRIENDS: f4_pastyla_* -> pastila_*, f4_house_start -> imbir_house_start, f4_cheer -> pastila_cheer); its
 * captions f4_name_* are `sweet_fullname_*`, beside the short `sweet_name_*` the grey build shows. The cat's three lines
 * of the hub after this world are in the hub's strings (hub_sweet_*).
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `sweet_` or a character's id: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { VoiceStyle, WorldStrings } from '../../ui/strings';

const uk = {
  // the cat's lines heard only in this world, in its voice (moved out of the core's voice 2026-12-04): the reminder of
  // the potion its resident spoke of (src/game/explore-lead.ts) and Pip's command of its place (src/game/pip-world.ts)
  remember_pastila: 'Пам\'ятаєш, Пастила казала про хмаринкове зілля? Тепер можна зварити!',
  pip_cat_go_cake: 'Піп просить: іди до великого торта!',
  subtitle: 'Солодка країна', sweet_to_tree: 'До Дерева', sweet_part: 'Рубін-льодяник!', sweet_count: '{n} з 5',
  sweet_house: 'Будиночок', sweet_millstone: 'Жорно',
  // the doors of Imbir's room (./room.ts): not spoken
  sweet_room: 'Зайти', sweet_out: 'Вийти',
  // the button of the lemonade fountain on the square (a secret, ./secrets.ts): not spoken
  sweet_lemonade: 'Лимонад',
  // the subtitle on the way to Imbir's house (WORLD-21, ./house.ts): under the recorded "let's put it together"
  sweet_house_way: 'Збери будиночок Імбиря: кожну деталь — на її місце.',
  // the subtitles of Tyanuchka's scales (WORLD-22, ./scales.ts): under the recorded questions of the panel
  sweet_scales_ask: 'Постав гирю-льодяник, щоб терези врівноважилися.',
  sweet_scales_sign: 'Яка чаша важча? Постав знак: більше, менше чи дорівнює.',
  // the subtitles of Kakao's shape bridge (WORLD-20, ./bridge.ts): on the way to the river, and the rule he names, under
  // the recorded "let's find together those that are alike" (the eight recorded questions of the bridge are not in the game
  // yet). A rule's text keeps to two lines of the bubble on a phone held sideways: a third line covered the new deck's places
  // (the pictures of 2026-11-23)
  sweet_bridge_way: 'Біжи до річки: Какао будує фігурний місток.',
  sweet_bridge_circle: 'Тільки круги! Торкайся плиток-кругів.',
  sweet_bridge_square: 'Тільки квадрати! Торкайся плиток-квадратів.',
  sweet_bridge_triangle: 'Тільки трикутники! Торкайся плиток-трикутників.',
  sweet_bridge_rect: 'Тільки прямокутники! Торкайся плиток-прямокутників.',
  sweet_bridge_oval: 'Тільки овали! Торкайся плиток-овалів.',
  sweet_bridge_rhombus: 'Тільки ромби! Торкайся плиток-ромбів.',
  sweet_bridge_corners3: 'Тільки ті, у кого три кути! Торкайся їх.',
  sweet_bridge_roundNotRed: 'Круглі, але не червоні! Торкайся таких плиток.',
  sweet_bridge_cornersNotBlue: 'З кутиками, але не сині! Торкайся таких плиток.',
  // the characters' names (not spoken: the grey build's figures carry no line of their own yet)
  sweet_name_pastila: 'Пастила', sweet_name_imbir: 'Імбир', sweet_name_tyanuchka: 'Тягучка', sweet_name_kakao: 'Какао', sweet_name_polosatik: 'Смугастик',
  // --- the world's own lines (docs/worlds/world-4.md; the draft of 2026-11-18): the cat's `sweet_*`, each character's
  // `<id>_*` in its own voice (./voices.ts)
  // the cutscenes (WORLD-13): the cat
  sweet_story_intro_1: 'За порталом є Солодка країна. Там завжди було весело.',
  sweet_story_intro_2: 'Рубін радості розколовся, і все довкола зблякло.',
  sweet_story_intro_3: 'Знайдімо рубінчики — і радість повернеться!',
  sweet_story_back_1: 'Рубінчики злетілися до торта. Рубін радості знову цілий!',
  sweet_story_back_2: 'Карусель крутиться, а всі довкола сміються!',
  sweet_story_back_3: 'Віднесімо світло Рубіна додому, до Великого Дерева.',
  // the flyover (WORLD-11): the cat
  sweet_flyover: 'Ось і Солодка країна! Бачиш торт-палац? Його видно звідусіль.',
  // the characters, each in its own voice (./voices.ts)
  pastila_hi: 'Ой, гостя! Я Пастила, фея-кондитерка. Пригощайся, мила!',
  // the cauldron made more seen, part C2 (the customer's word of 2026-11-28): a world's potion asked by its character
  pastila_potion_hint: 'Кажуть, на Небесних островах є хмаринкове зілля. От би з нього крем!',
  pastila_potion_ask: 'Хочу зробити крем, легкий, як хмаринка! Звариш хмаринкове зілля?',
  pastila_potion_thanks: 'Ох, який повітряний крем! Дякую, сонечко!',
  pastila_t1: 'Я спекла тістечка на двох тацях. Скільки їх разом?',
  pastila_t2: 'У коробці бракує цукерок. Скільки треба докласти?',
  pastila_t3: 'Де більше печива? Ой, я знову все переплутала!',
  pastila_done: 'Дякую, мила! Тримай рубінчик — він солодкий, як усмішка.',
  pastila_again_1: 'Свіжі тістечка якраз із печі! Пригостити тебе?',
  pastila_again_2: 'Де ж моя качалка? А, ось вона, у кишені!',
  imbir_hi: 'Привіт-привіт! Я Імбир, пряниковий чоловічок. Мій будиночок розсипався!',
  imbir_t1: 'Пряники лежать у коробках десятками. Порахуймо, скільки всього!',
  imbir_t2: 'Я прикрашаю паркан глазурʼю. Яка смужка наступна?',
  imbir_t3: 'А тепер — мій будиночок! Збери його по шматочках, будь ласка!',
  imbir_done: 'Мій будиночок цілий! А всередині… рубінчик! Це тобі!',
  imbir_again_1: 'Заходь у гості! Тепер у мене є дах і віконця!',
  imbir_again_2: 'Ой, а я трішки покусав свій паркан. Тільки нікому!',
  tyanuchka_hi: 'Гей-гей! Я Тягучка, найсильніший мармеладник на ринку!',
  tyanuchka_t1: 'Я продав кілька цукерок. Скільки лишилося на прилавку?',
  tyanuchka_t2: 'Мармеладки змішалися! Розклади їх по кольорах.',
  tyanuchka_t3: 'Мої терези стоять криво. Допоможи їх вирівняти!',
  tyanuchka_done: 'Ох і спритна! Тримай рубінчик. Важкий, га? Жартую!',
  tyanuchka_pet_ask: 'Мій малий Желейка десь у цукерковому саду. Знайдеш його?',
  tyanuchka_again_1: 'Дивись, як я підкину гирю! Ой… краще не треба.',
  tyanuchka_again_2: 'Я такий сильний, а все одно тремчу, як желе. Хе-хе!',
  kakao_hi: 'Добридень. Я Какао, мельник. Люблю, коли все на своєму місці.',
  kakao_t1: 'Шоколадна річка застигла. Збудуймо місток із потрібних плиток.',
  kakao_t2: 'Запамʼятай, у якому мішку яке борошно. Я перевірю.',
  kakao_t3: 'Яке число більше? Постав правильний знак між мішками.',
  kakao_done: 'Усе на своїх місцях. Порядок — це теж радість.',
  kakao_hint: 'Те, що шукаєш, сховалося в жорнах млина. Подивись там.',
  kakao_again_1: 'Чуєш, як рипить млин? Отак він мене вітає.',
  kakao_again_2: 'Кругле до круглого, квадратне до квадратного. Ти вже знаєш.',
  polosatik_hi: 'Стій! Хто йде? А, це ти… Я Смугастик, вартовий саду.',
  polosatik_t1: 'Льодяники загубили пари. Знайдеш, який до якого?',
  polosatik_t2: 'Цукерки на деревах висять рядочком. Якого числа бракує?',
  polosatik_t3: 'Скільки льодяників буде разом? Рахуй уважно!',
  polosatik_done: 'Сад у безпеці! Тримай рубінчик. Ти — справжня вартова!',
  polosatik_again_1: 'Я стою на посту! Але з тобою можна й погратися.',
  polosatik_again_2: 'Смужка біла, смужка червона… Я весь у смужечку!',
  // undefined
  imbir_house_start: 'Кожна деталь має своє місце. Знайди, куди вона пасує!',
  imbir_house_fit: 'Пасує! Ще трішки — і будиночок готовий.',
  sweet_house_hint_1: 'Подивись на форму: дах гострий, а віконце кругле.',
  sweet_house_hint_2: 'Я покажу контур. Бачиш, яка деталь у нього влізе?',
  sweet_house_hint_3: 'Ось ця деталь світиться. Постав її!',
  imbir_house_exit: 'Відпочинь! Я посторожу те, що ми вже зібрали.',
  imbir_house_resume: 'Ти повернулася! Будуємо далі.',
  imbir_house_finish: 'Будиночок готовий! Відчиняй двері!',
  sweet_ruby_house_found: 'Рубінчик у пряниковому будиночку! От несподіванка!',
  // undefined
  kakao_bridge_start: 'Шукай плитки тієї фігури, яку я назву.',
  kakao_bridge_ask_circle: 'Лише кола!',
  kakao_bridge_ask_square: 'Лише квадрати!',
  kakao_bridge_ask_triangle: 'Лише трикутники!',
  kakao_bridge_ask_rectangle: 'Лише прямокутники!',
  kakao_bridge_ask_oval: 'Лише овали!',
  kakao_bridge_ask_rhombus: 'Лише ромби!',
  kakao_bridge_ask_round_not_red: 'Круглі, але не червоні!',
  kakao_bridge_ask_corner_not_blue: 'З кутиками, але не сині!',
  sweet_bridge_hint_1: 'Придивись до кутиків і боків кожної плитки.',
  sweet_bridge_hint_2: 'Я обведу потрібну фігуру. Шукай таку саму!',
  sweet_bridge_hint_3: 'Ось ця плитка світиться. Торкнися її!',
  kakao_bridge_finish: 'Місток готовий. Рівненько, як я люблю.',
  // undefined
  tyanuchka_scales_start: 'Постав гирю, щоб терези вирівнялися!',
  tyanuchka_scales_start_sign: 'Що важче? Постав між шальками правильний знак!',
  sweet_scales_hint_1: 'Склади цукерки на одній шальці. Скільки там разом?',
  sweet_scales_hint_2: 'Порахуймо разом обидві шальки.',
  sweet_scales_hint_3: 'Ось що світиться. Спробуй!',
  tyanuchka_scales_finish: 'Рівно! Оце я розумію — точність!',
  tyanuchka_scales_more: 'Рівно! А можна врівноважити ще інакше?',
  // the secrets and the pet (the cat), the ruby of the mill
  sweet_secret_box: 'Ого, під містком коробка цукерок! А в ній зірочки!',
  sweet_secret_cotton: 'Цукрова вата підкидає вгору! Що там, на даху?',
  sweet_secret_lemonade: 'Фонтан лимонаду! Дивись, у бризках веселка!',
  sweet_secret_gum: 'Яка велика бульбашка з жуйки! Ой, луснула — конфеті!',
  // the secret places (plan sweet-secrets-2026-11-27): the cave behind the chocolate waterfall, Imbir's room
  sweet_secret_cave: 'За водоспадом печера! Тут золоті цукерки!',
  sweet_room_in: 'Який затишний будиночок! Пахне пряниками.',
  sweet_secret_room: 'У банці пряники-зірочки! Ось твої зірочки.',
  imbir_room: 'Заходь, у мене вдома затишно!',
  // Imbir's sign (PLAY-46, ./sign.ts): he asks to pick one, and once - on a later visit - remarks the one she picked
  imbir_sign_ask: 'Обери вивіску для мого будиночка!',
  imbir_sign_seen: 'Твоя вивіска — найкраща на всій вулиці!',
  // its card and its button by the sign: not spoken
  sweet_sign: 'Вивіска', sweet_sign_star: 'Зірочка', sweet_sign_heart: 'Сердечко',
  // hide-and-seek with Imbir (PLAY-52, ./hide-play.ts): he asks for a game, goes to hide, answers a sign, is found
  imbir_hide_ask: 'Пограймо в хованки? Я сховаюся, а ти шукай!',
  imbir_hide_go: 'Заплющ очі! Раз, два, три — шукай мене!',
  imbir_hide_here: 'Хі-хі! Я тут!',
  imbir_hide_found: 'Знайшла! Ти найкраща шукачка!',
  // --- Imbir and the case of the bitten fence (./fence-play.ts): the buttons (not spoken), his lines and the cat's
  sweet_fence_look: '🔍 Роздивитися планки', sweet_fence_done: '✅ Готово',
  imbir_fence_ask: 'Ой-ой! Хтось покусав мій паркан! Я сам знайду, хто це!',
  sweet_fence_try: 'Спробуй скласти надкусані планки разом.',
  imbir_fence_nose: 'Ой, а це хто визирає? Желейка!',
  imbir_fence_own: 'Гаразд, перші дві я покуштував. А третя справді була для краси.',
  sweet_fence_windows: 'Зробимо в паркані віконця? Торкайся планок, де їм бути.',
  imbir_fence_cookie: 'Свіже печиво — гостям! Через віконце, кожному!',
  imbir_fence_again: 'Тепер у мого паркану віконця. Кусати не буду… майже.',
  // its card and the action button while he hides: not spoken
  sweet_hide_play: 'Грати', sweet_hide_sign: '📣 Подай знак!',
  sweet_scales_free: 'Терези',
  // Pastila's figurine (PLAY-62, ./figure-play.ts): she asks to turn it, glad when the picture is whole; the action button
  pastila_figure_ask: 'Моя цукрова фігурка підросла! Поверни її — нехай картинка складеться з моєю половинкою.',
  pastila_figure_done: 'Склалося! Тепер картинка ціла!',
  sweet_figure_turn: '🔄 Поверни фігурку',
  sweet_pet_found: 'Ось де Желейка, між льодяниками! Застрибав до тебе.',
  sweet_pet_follow: 'Желейка стрибатиме з тобою. Тепер ви друзі!',
  sweet_ruby_mill_found: 'Ось він, рубінчик у жорнах! Какао знав, де шукати.',
  // the finale of the world (the cat; the cheer is Pastila's)
  sweet_all_rubies: 'Усі рубінчики в нас! Ходімо до торта-палацу.',
  sweet_ruby_whole: 'Рубінчики склалися докупи — Рубін радості знову цілий!',
  pastila_cheer: 'Дякуємо, Хранителько! Солодка країна знову сміється!',
  sweet_final_text: 'Ти повернула радість Солодкій країні!',
  sweet_free: 'Гуляй скільки хочеш! Тут ще багато смаколиків і таємниць.',
  // the world coming alive (WORLD-09): the cat
  sweet_magic_1: 'Дивись, цукерки знову кольорові! Країна прокидається.',
  sweet_magic_3: 'Льодяники світяться, а метелики-карамельки кружляють!',
  sweet_magic_5: 'Як усе блищить! Країна от-от засміється.',
  // the captions, not spoken: the world's title, the artifact, the card of a part, the full names of the characters and the pet,
  // the book's buttons of the cut-scenes (./story.ts)
  sweet_world_title: 'Солодка країна',
  sweet_story_title_intro: 'Початок історії Солодкої країни', sweet_story_title_ruby: 'Рубін радості повернувся',
  sweet_artifact: 'Рубін радості',
  sweet_part_card: 'Рубінчик',
  sweet_fullname_pastila: 'Фея-кондитерка Пастила',
  sweet_fullname_imbir: 'Пряниковий чоловічок Імбир',
  sweet_fullname_tyanuchka: 'Мармеладний силач Тягучка',
  sweet_fullname_kakao: 'Мельник Какао',
  sweet_fullname_polosatik: 'Льодяник-вартовий Смугастик',
  sweet_fullname_pet: 'Мармеладний ведмедик Желейка',
  // the short adventure of a golden star with English off (src/game/star-trail.ts, PLAY-34): the cat names the place
  // of Pip's gift by its form of ./en-places.ts
  sweet_trail_pink_cake: 'Подивись біля рожевого торта!',
  sweet_trail_chocolate_cake: 'Подивись біля шоколадного торта!',
  sweet_trail_yellow_cake: 'Подивись біля жовтого торта!',
  // the world's wings, given by tyanuchka for the potion and stars (src/game/world-wings.ts; the customer's «годятся» of 2026-12-08)
  tyanuchka_wings_offer: 'Карамельні крила! Міцні, як я! Зілля легкості й тридцять зірочок — і вони твої.',
  tyanuchka_wings_give: 'Тримай! Трошки липкі, зате тримають міцно!',
};

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.

/** The lines spoken, with the intonation of their recording. */
const spoken = {
  tyanuchka_wings_offer: 'joy', tyanuchka_wings_give: 'joy',
  imbir_fence_ask: 'joy', sweet_fence_try: 'warm', imbir_fence_nose: 'joy', imbir_fence_own: 'warm', sweet_fence_windows: 'warm', imbir_fence_cookie: 'joy', imbir_fence_again: 'warm',
  remember_pastila: 'warm',
  pip_cat_go_cake: 'warm',
  sweet_story_intro_1: 'warm',
  sweet_story_intro_2: 'calm',
  sweet_story_intro_3: 'joy',
  sweet_story_back_1: 'joy',
  sweet_story_back_2: 'joy',
  sweet_story_back_3: 'warm',
  sweet_flyover: 'joy',
  pastila_hi: 'warm',
  pastila_potion_hint: 'warm', pastila_potion_ask: 'warm', pastila_potion_thanks: 'joy',
  pastila_t1: 'warm',
  pastila_t2: 'warm',
  pastila_t3: 'joy',
  pastila_done: 'joy',
  pastila_again_1: 'warm',
  pastila_again_2: 'joy',
  imbir_hi: 'joy',
  imbir_t1: 'warm',
  imbir_t2: 'joy',
  imbir_t3: 'joy',
  imbir_done: 'joy',
  imbir_again_1: 'joy',
  imbir_again_2: 'joy',
  imbir_sign_ask: 'joy', imbir_sign_seen: 'joy',
  imbir_hide_ask: 'joy', imbir_hide_go: 'joy', imbir_hide_here: 'joy', imbir_hide_found: 'joy',
  pastila_figure_ask: 'warm', pastila_figure_done: 'joy',
  tyanuchka_hi: 'joy',
  tyanuchka_t1: 'warm',
  tyanuchka_t2: 'warm',
  tyanuchka_t3: 'joy',
  tyanuchka_done: 'joy',
  tyanuchka_pet_ask: 'warm',
  tyanuchka_again_1: 'joy',
  tyanuchka_again_2: 'joy',
  kakao_hi: 'calm',
  kakao_t1: 'calm',
  kakao_t2: 'calm',
  kakao_t3: 'calm',
  kakao_done: 'warm',
  kakao_hint: 'calm',
  kakao_again_1: 'calm',
  kakao_again_2: 'warm',
  polosatik_hi: 'warm',
  polosatik_t1: 'warm',
  polosatik_t2: 'warm',
  polosatik_t3: 'joy',
  polosatik_done: 'joy',
  polosatik_again_1: 'joy',
  polosatik_again_2: 'joy',
  imbir_house_start: 'joy',
  imbir_house_fit: 'joy',
  sweet_house_hint_1: 'warm',
  sweet_house_hint_2: 'warm',
  sweet_house_hint_3: 'warm',
  imbir_house_exit: 'warm',
  imbir_house_resume: 'joy',
  imbir_house_finish: 'joy',
  sweet_ruby_house_found: 'joy',
  kakao_bridge_start: 'calm',
  kakao_bridge_ask_circle: 'calm',
  kakao_bridge_ask_square: 'calm',
  kakao_bridge_ask_triangle: 'calm',
  kakao_bridge_ask_rectangle: 'calm',
  kakao_bridge_ask_oval: 'calm',
  kakao_bridge_ask_rhombus: 'calm',
  kakao_bridge_ask_round_not_red: 'calm',
  kakao_bridge_ask_corner_not_blue: 'calm',
  sweet_bridge_hint_1: 'warm',
  sweet_bridge_hint_2: 'warm',
  sweet_bridge_hint_3: 'warm',
  kakao_bridge_finish: 'warm',
  tyanuchka_scales_start: 'joy',
  tyanuchka_scales_start_sign: 'joy',
  sweet_scales_hint_1: 'warm',
  sweet_scales_hint_2: 'warm',
  sweet_scales_hint_3: 'warm',
  tyanuchka_scales_finish: 'joy',
  tyanuchka_scales_more: 'joy',
  sweet_secret_box: 'joy',
  sweet_secret_cotton: 'joy',
  sweet_secret_lemonade: 'joy',
  sweet_secret_gum: 'joy',
  sweet_secret_cave: 'joy',
  sweet_room_in: 'warm',
  sweet_secret_room: 'joy',
  imbir_room: 'warm',
  sweet_pet_found: 'joy',
  sweet_pet_follow: 'warm',
  sweet_ruby_mill_found: 'joy',
  sweet_all_rubies: 'joy',
  sweet_ruby_whole: 'joy',
  pastila_cheer: 'joy',
  sweet_final_text: 'joy',
  sweet_free: 'warm',
  sweet_magic_1: 'joy',
  sweet_magic_3: 'joy',
  sweet_magic_5: 'joy',
  sweet_trail_pink_cake: 'warm', sweet_trail_chocolate_cake: 'warm', sweet_trail_yellow_cake: 'warm',
} as const satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

export const strings = { id: 'sweet', table: { uk }, spoken } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { sweet: typeof strings }
}
