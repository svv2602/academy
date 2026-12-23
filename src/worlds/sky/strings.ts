/**
 * The texts of the Sky Islands (./index.ts, WORLD-05/WORLD-12): the world's subtitle, the buttons of the arch to the
 * Tree and of the airship, the card of a ray, the two places where a ray lies in the world, the bubbles of its tasks in
 * the world, and the characters' names (the Ukrainian ones of the customer's decision 2026-11-18, question 1; the parts
 * of the Star are «промінчики», not «зірочки» - the stars are the game's reward).
 *
 * The world's own lines (docs/worlds/world-5.md, the draft taken on 2026-11-18, "Принять всё": 84 of the world) are
 * listed in `spoken` and recorded (./clips.json): the cat's under `sky_*`, each character's under `<id>_*` (./voices.ts
 * says who speaks with which voice), as the Sweet Land's. The draft's ids `f5_*` become `sky_*` (the cat's) and `<id>_*`
 * (a character's, the ids of ./index.ts FRIENDS: f5_hromykhalo_* -> gromykhalo_*, f5_merekhtii_* -> mertsal_*,
 * f5_viterets_* -> veterok_*, f5_tsvirinka_* -> chirika_*; a line of a task in the world or of the airship goes to who
 * says it: f5_ship_board -> veterok_ship_board, f5_clock_step_1 -> mertsal_clock_step_1, f5_clock_chime ->
 * mertsal_clock_chime; f5_to_tree -> sky_tree_calls, beside the button sky_to_tree); its captions f5_name_* are `sky_fullname_*`, beside the short `sky_name_*`. The cat's two lines
 * of the hub for this world are in the hub's strings (hub_sky_*).
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `sky_` or a character's id: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { WorldStrings } from '../../ui/strings';

const uk = {
  // the cat's line heard only in this world, in its voice (moved out of the core's voice 2026-12-04): Pip's command of
  // its place (src/game/pip-world.ts)
  pip_cat_go_cloud: 'Піп просить: знайди білу хмаринку!',
  subtitle: 'Небесні острови', sky_to_tree: 'До Дерева', sky_part: 'Промінчик Зірки!', sky_count: '{n} з 5',
  sky_clock: 'Годинник', sky_flowers: 'Квіти', sky_ship: 'На корабель', sky_ship_back: 'До причалу', sky_plane_go: '✈️ Летіти',
  // the cloud bridge (WORLD-25): the bubble on the way to the gap, under the recorded question of addition
  sky_bridge_way: 'До хмаринок на мосту до дракона!',
  // the observatory's clock (WORLD-24): the bubble on the way (the gears found so far), the action button by a gear
  sky_clock_way: 'Шестерні для годинника: {n} з 3', sky_gear: 'Шестерня',
  // the route of the winds (WORLD-23): the bubble on the way to the map's table and over it
  sky_winds_way: 'Проклади кораблику шлях вітрами до островка!',
  // the secrets (PLAY-07, ./secrets.ts): the action button by the windmill on the edge, and by the rainbow on the lower ledge
  sky_secret_mill: 'Вітрячок', sky_secret_up: 'Нагору',
  // the cat when Pushok is found by the windmills, and after (PLAY-09): to record with the world's voice (the lead, 2026-11-25)
  sky_pet_found: 'Ось де Пушок, за вітряком! Біжить до тебе.',
  sky_pet_follow: 'Пушок гулятиме з тобою. Тепер ви друзі!',
  // the cut-scenes (WORLD-13, ./story.ts): the cat's lines (the draft of 2026-11-18, docs/worlds/world-5.md), to record
  // with the world's voice; the book's buttons of the scenes, not spoken
  sky_story_intro_1: 'Високо над усіма світами ширяють Небесні острови.',
  sky_story_intro_2: 'Зірка часу розкололася, і час на островах застиг.',
  sky_story_intro_3: 'Знайдімо промінчики — і годинник знову піде!',
  sky_story_back_1: 'Промінчики злетілися до купола. Зірка часу знову ціла!',
  sky_story_back_2: 'Годинник іде, а хмарки складаються у звірят!',
  sky_story_back_3: 'Віднесімо світло Зірки додому, до Великого Дерева.',
  sky_story_title_intro: 'Початок історії Небесних островів', sky_story_title_star: 'Зірка часу повернулася',
  // --- the world's own lines (docs/worlds/world-5.md; the draft taken on 2026-11-18, "Принять всё"): the cat's `sky_*`,
  // each character's `<id>_*` in its own voice (./voices.ts); the draft's `f5_*` ids renamed so
  // the flyover (WORLD-11) and the edge of an island: the cat
  sky_flyover: 'Ось і Небесні острови! Бачиш вежу з годинником? Її видно звідусіль.',
  sky_edge: 'Тут край острова. Далі — лише хмаринки, тож тримаймося стежки.',
  // the airship's flight (WORLD-23): Veterok, and the cat on board
  veterok_ship_board: 'Усі на палубу! Тримайтеся, зараз злетимо!',
  sky_ship_fly: 'Ух, як високо! А мені зовсім не страшно. Ну… майже.',
  veterok_ship_land: 'Прилетіли! Твій маршрут привів нас точно сюди.',
  veterok_ship_back: 'Летимо назад! Корабель уже знає дорогу.',
  // the characters, each in its own voice (./voices.ts)
  lazur_hi: 'Вітаю, мила! Я Лазур. Я ліплю хмаринки, як сніжки.',
  lazur_t3: 'Між островами бракує мосту. Складімо його з хмаринок!',
  lazur_done: 'Який гарний міст! Дякую, мила. Тримай промінчик.',
  lazur_again_1: 'Хочеш, зліплю тобі хмаринку-котика? Ось, тримай!',
  lazur_again_2: 'Тут, угорі, так тихо. Посидь зі мною на хмаринці.',
  gromykhalo_hi: 'Гр-р-р… Привіт! Я Громихало. Тільки не дивися вниз, гаразд?',
  gromykhalo_done: 'Ох і розумниця! Тримай промінчик. А я… посиджу подалі від краю.',
  gromykhalo_again_1: 'Дракон, який боїться висоти! Смішно, правда? Хе-хе.',
  gromykhalo_again_2: 'Сьогодні я злетів трішечки вище! Ну, на одну лапку.',
  mertsal_hi: 'А, гостя! Я Мерехтій, звіздар. Колись я памʼятав усі зорі.',
  mertsal_t3: 'Мій годинник зупинився. Допоможи його полагодити — крок за кроком.',
  mertsal_done: 'Тік-так… Годинник іде! А в ньому щось засвітилося.',
  mertsal_again_1: 'Подивись у мою трубу. Бачиш, як мерехтить твоя зірочка?',
  mertsal_again_2: 'Я знову щось забув… А, згадав: ти — мій друг!',
  veterok_hi: 'Агов! Я Вітерець, юнга повітряного корабля. Полетиш зі мною?',
  veterok_t3: 'Проклади маршрут вітрів — і полетимо на далекий острівець!',
  veterok_done: 'Ти справжня штурманка! Дивись, на острівці щось сяє!',
  // the cauldron made more seen, part C2 (the customer's word of 2026-11-28): a world's potion asked by its character
  veterok_potion_ask: 'Мій повітряний змій ніяк не злітає! Звариш зілля легкості?',
  veterok_potion_thanks: 'Ура, летить! Дякую! Це тобі!',
  veterok_again_1: 'Капітан каже, що з тебе вийде чудова пілотка!',
  veterok_again_2: 'Колись я облечу всі світи! А ти вже облетіла.',
  chirika_hi: 'Цвірінь! Я Цвірінька, листоноша! Я все-все-все знаю!',
  chirika_done: 'Усі листи на місці! Тримай промінчик — це тобі посилка!',
  chirika_pet_ask: 'Ой, хмарний баранчик Пушок відбився від отари. Знайдеш його?',
  chirika_again_1: 'Новина! Громихало сьогодні глянув униз. Цілу секундочку!',
  chirika_again_2: 'Лечу, лечу! Ой, а листа для тебе сьогодні немає. Бувай!',
  // her letter by a picture (PLAY-51, ./letter.ts): as she takes it by the crossing, as it is in its mailbox
  chirika_letter_go: 'Цвірінь! Віднеси листа туди, що на малюнку!',
  chirika_letter_done: 'Лист дійшов! Бачиш прапорець? Дякую!',
  // the letter's buttons (not spoken): on its card, by a mailbox
  sky_letter_take: 'Віднесу!', sky_letter_put: 'Вкинути лист',
  // the route of the winds (WORLD-23): Veterok, the hints the cat's
  veterok_route_start: 'Клади стрілки вітру, щоб кораблик облетів грозові хмарки.',
  veterok_route_go: 'Готово? Тоді — у путь!',
  veterok_route_stop: 'Ой, грозова хмарка! Повертаємося. Стрілки лишилися на місцях.',
  sky_route_hint_1: 'Подивись, де хмарки, і обійди їх стороною.',
  sky_route_hint_2: 'Простеж шлях від причалу до острівця пальчиком.',
  sky_route_hint_3: 'Ось ця стрілка світиться. Постав її!',
  veterok_route_ok: 'Кораблик долетів! Тепер — на справжній корабель!',
  veterok_route_exit: 'Відпочинь! Я посторожу твої стрілки.',
  // the observatory's clock (WORLD-24): Mertsal, the cat when a gear turns
  mertsal_clock_step_1: 'Шестерні розкотилися по острову. Знайди їх, будь ласка.',
  mertsal_clock_step_2: 'Тепер постав шестерні на вісь — за візерунком.',
  mertsal_clock_step_3: 'Лишилися стрілки. Розвʼяжи приклад — і вони стануть на місце.',
  sky_clock_tick: 'Чуєш? Шестерня закрутилася! Ще трішки.',
  mertsal_clock_exit: 'Відпочинь. Годинник почекає — він уміє чекати.',
  mertsal_clock_resume: 'Повернулася? Продовжимо з того місця, де зупинилися.',
  // the cloud bridge (WORLD-25): Lazur, the hints the cat's
  lazur_bridge_start: 'Ступай на хмаринку з правильною відповіддю — вона стане сходинкою.',
  lazur_bridge_step: 'Хмаринка ущільнилася! Далі, мила.',
  sky_bridge_hint_1: 'Спершу дорахуй до десяти, а тоді — далі.',
  sky_bridge_hint_2: 'Порахуймо разом, по одному.',
  sky_bridge_hint_3: 'Ось ця хмаринка світиться. Ступай на неї!',
  lazur_bridge_finish: 'Міст готовий! Тепер можна гуляти з острова на острів.',
  // the secrets (PLAY-07), the rays in the world: the cat
  sky_secret_chest: 'Ого, на крихітному острівці скриня! А в ній зірочки!',
  sky_secret_slide: 'Веселкова гірка! Їдь униз — що там, на уступі?',
  sky_secret_shapes: 'Дивись, хмарки складаються у звірят! Ось зайчик, а ось рибка!',
  sky_secret_nest: 'Драконята прокинулися! Кружляють довкола тебе.',
  sky_ray_clock_found: 'Промінчик у годиннику! Мерехтій і забув, що сховав його там.',
  sky_ray_island_found: 'Ось він, промінчик на далекому острівці! Твій маршрут не підвів.',
  // the finale: the cat, Mertsal at the clock's chime
  sky_all_rays: 'Усі промінчики в нас! Ходімо до обсерваторії.',
  sky_star_whole: 'Промінчики склалися докупи — Зірка часу знову ціла!',
  mertsal_clock_chime: 'Дякую, Хранителько! Час знову йде — у всіх світах!',
  sky_final_text: 'Ти повернула час Небесним островам!',
  sky_tree_calls: 'Усі скарби повернулися! Велике Дерево кличе нас.',
  // the world comes alive (WORLD-09): the cat at the 1st, 3rd and 5th ray
  sky_magic_1: 'Дивись, хмарки попливли! Острови прокидаються.',
  sky_magic_3: 'Вітряки крутяться, а драконята літають!',
  sky_magic_5: 'Яке золоте небо! Уже видно перші зорі.',
  // the full names under a character's card (not spoken; the short `sky_name_*` the grey build shows stay)
  sky_fullname_lazur: 'Хмарна фея Лазур', sky_fullname_gromykhalo: 'Добрий дракон Громихало', sky_fullname_mertsal: 'Звіздар Мерехтій', sky_fullname_veterok: 'Юнга Вітерець', sky_fullname_chirika: 'Ластівка-листоноша Цвірінька', sky_fullname_pet: 'Хмарний баранчик Пушок',
  // the characters' short names (not spoken)
  sky_name_lazur: 'Лазур', sky_name_gromykhalo: 'Громихало', sky_name_mertsal: 'Мерехтій', sky_name_veterok: 'Вітерець', sky_name_chirika: 'Цвірінька',
  // the wonder of the sky (PLAY-62, ./ledge-play.ts): the cloud by the pier's west edge thins and shows a ledge with a
  // flag; the action button by the edge, and Veterok's word as she shows it to him
  sky_ledge_show: '👉 Покажи Вітерцю',
  veterok_ledge_show: 'Ого, прапорець! Звідти дме вітер — розправляю парус!',
  // Gromykhalo's first flight (./flight-play.ts; the customer's «тексти - ок», 2026-12-07): the action buttons - by him,
  // and at the edge; his words of the scene, and his word of a meeting again after it
  sky_flight_help: '☁️ Допоможи Громихалу', sky_flight_cheer: '💪 Ти зможеш!',
  gromykhalo_fly_ask: 'Знаєш… я хочу перелетіти на хмаринку. Сам. Тільки дуже боюся. Обереш мені хмаринку?',
  gromykhalo_fly_pick: 'Оцю? Вона така мʼяка… Підеш зі мною до краю?',
  gromykhalo_fly_edge: 'Ой, як високо… Лапки тремтять. Скажеш, що я зможу?',
  gromykhalo_fly_go: 'Раз… два… три… ЛЕЧУ-У-У!',
  gromykhalo_fly_done: 'Я перелетів! Сам! Ну… майже сам — разом із тобою. Дякую!',
  gromykhalo_again_flown: 'Памʼятаєш мою хмаринку? Тепер я щоранку туди літаю!',
  // --- Chirika's own letter (./postcard-play.ts): the button, the pictures of the card (not spoken), her lines and the cat's
  sky_post_help: '✉️ Лист для Цвіріньки', sky_post_sun: 'Сонечко', sky_post_flower: 'Квітка', sky_post_heart: 'Серце',
  chirika_post_ask: 'Я знаю адресу кожного на острові… А мені ніхто ніколи не писав.',
  sky_post_pick: 'Давай напишемо їй листівку! Обери малюнок.',
  sky_post_signs: 'Замість адреси намалюємо прикмети: крила, хвіст вилочкою і сумку.',
  chirika_post_map: 'Крила тут у половини острова. Хвіст вилочкою… вже цікавіше. А сумка в кого?',
  chirika_post_mine: 'Мені? А можна я сама відкрию?',
  chirika_post_open: 'Це найкращий лист у моєму житті! Носитиму його з собою.',
  chirika_post_again: 'Твоя листівка в мене в сумці. Я щодня на неї дивлюся!',
  // the world's wings, given by mertsal for the potion and stars (src/game/world-wings.ts; the customer's «годятся» of 2026-12-08)
  mertsal_wings_offer: 'Хмаринкові крила піднімуть тебе до самих зір. Принеси хмаринкове зілля й сорок зірочок.',
  mertsal_wings_give: 'Ось вони, хмаринкові крила. На наших островах вони піднімуть найвище.',
  // the leap «Хто далі» (./leap-play.ts; the customer's word of 2026-12-17): the cat asks, says the rule, cheers the flag, the
  // record and the end; the buttons and the card's answer are not spoken
  sky_leap_ask: 'Стрибнемо з хмаринки на хмаринку?',
  sky_leap_how: 'Біжи й стрибай біля лінії!',
  sky_leap_land: 'Ого! Ось твій прапорець!',
  sky_leap_record: 'Твій найдальший стрибок! Золотий прапорець!',
  sky_leap_end: 'Гарно літаєш! Стрибнемо ще?',
  sky_leap_button: '🚩 Хто далі', sky_leap_yes: 'Біжу!', sky_leap_back: '☁️ Назад',
  // --- the errands of the day after the finale (src/game/errand-play.ts, the list in ./index.ts ERRANDS)
  mertsal_errand_starmap: 'Віднеси Вітерцю мою карту зірок!',
  veterok_errand_starmap_thx: 'Тепер не заблукаю! Дякую!',
  lazur_errand_fluff: 'Збери три пушинки хмар біля млинів!',
  lazur_errand_fluff_thx: 'Мʼякенькі! Дякую!',
  gromykhalo_errand_shipbell: 'Принеси з пристані мій дзвоник!',
  gromykhalo_errand_shipbell_thx: 'Бом! Дякую, маленька!',
  veterok_errand_kite: 'Віднеси повітряного змія Громихалові!',
  gromykhalo_errand_kite_thx: 'Змій! Політаємо! Дякую!',
};

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.

export const strings = { id: 'sky', table: { uk }, spoken: {
  mertsal_wings_offer: 'calm', mertsal_wings_give: 'calm',
  pip_cat_go_cloud: 'warm',
  sky_pet_found: 'joy', sky_pet_follow: 'warm',
  sky_story_intro_1: 'calm', sky_story_intro_2: 'calm', sky_story_intro_3: 'joy',
  sky_story_back_1: 'joy', sky_story_back_2: 'joy', sky_story_back_3: 'warm',
  sky_flyover: 'joy',
  sky_edge: 'warm',
  veterok_ship_board: 'joy',
  sky_ship_fly: 'joy',
  veterok_ship_land: 'joy',
  veterok_ship_back: 'warm',
  lazur_hi: 'warm',
  lazur_t3: 'joy',
  lazur_done: 'joy',
  lazur_again_1: 'joy',
  lazur_again_2: 'calm',
  gromykhalo_hi: 'joy',
  gromykhalo_done: 'joy',
  gromykhalo_again_1: 'joy',
  gromykhalo_again_2: 'joy',
  mertsal_hi: 'calm',
  mertsal_t3: 'calm',
  mertsal_done: 'joy',
  mertsal_again_1: 'warm',
  mertsal_again_2: 'warm',
  veterok_hi: 'joy',
  veterok_potion_ask: 'warm', veterok_potion_thanks: 'joy',
  veterok_t3: 'joy',
  veterok_done: 'joy',
  veterok_again_1: 'joy',
  veterok_again_2: 'joy',
  chirika_hi: 'joy',
  chirika_done: 'joy',
  chirika_pet_ask: 'warm',
  chirika_again_1: 'joy',
  chirika_again_2: 'joy',
  chirika_letter_go: 'joy',
  chirika_letter_done: 'joy',
  veterok_route_start: 'joy',
  veterok_route_go: 'joy',
  veterok_route_stop: 'warm',
  sky_route_hint_1: 'warm',
  sky_route_hint_2: 'warm',
  sky_route_hint_3: 'warm',
  veterok_route_ok: 'joy',
  veterok_route_exit: 'warm',
  mertsal_clock_step_1: 'calm',
  mertsal_clock_step_2: 'calm',
  mertsal_clock_step_3: 'calm',
  sky_clock_tick: 'joy',
  mertsal_clock_exit: 'warm',
  mertsal_clock_resume: 'warm',
  lazur_bridge_start: 'warm',
  lazur_bridge_step: 'joy',
  sky_bridge_hint_1: 'warm',
  sky_bridge_hint_2: 'warm',
  sky_bridge_hint_3: 'warm',
  lazur_bridge_finish: 'joy',
  sky_secret_chest: 'joy',
  sky_secret_slide: 'joy',
  sky_secret_shapes: 'joy',
  sky_secret_nest: 'joy',
  sky_ray_clock_found: 'joy',
  sky_ray_island_found: 'joy',
  sky_all_rays: 'joy',
  sky_star_whole: 'joy',
  mertsal_clock_chime: 'joy',
  sky_final_text: 'joy',
  sky_tree_calls: 'warm',
  sky_magic_1: 'joy',
  sky_magic_3: 'joy',
  sky_magic_5: 'joy',
  veterok_ledge_show: 'joy',
  gromykhalo_fly_ask: 'warm', gromykhalo_fly_pick: 'warm', gromykhalo_fly_edge: 'warm', gromykhalo_fly_go: 'joy', gromykhalo_fly_done: 'joy',
  gromykhalo_again_flown: 'joy',
  sky_leap_ask: 'joy', sky_leap_how: 'joy', sky_leap_land: 'joy', sky_leap_record: 'joy', sky_leap_end: 'joy',
  chirika_post_ask: 'warm', sky_post_pick: 'warm', sky_post_signs: 'warm', chirika_post_map: 'joy', chirika_post_mine: 'calm', chirika_post_open: 'joy', chirika_post_again: 'warm',
  mertsal_errand_starmap: 'warm', veterok_errand_starmap_thx: 'joy', lazur_errand_fluff: 'warm', lazur_errand_fluff_thx: 'joy', gromykhalo_errand_shipbell: 'warm', gromykhalo_errand_shipbell_thx: 'joy', veterok_errand_kite: 'joy', gromykhalo_errand_kite_thx: 'joy',
} } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { sky: typeof strings }
}
