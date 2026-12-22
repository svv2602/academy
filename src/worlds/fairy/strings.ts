/**
 * The texts of the first world, the Fairy Kingdom (ARCH-12): its story, its counters and its part of the book.
 * The texts every world shares are in src/ui/strings.ts; src/main.ts adds these with `addStrings` before the start screen.
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node, which strips the types
 * but cannot resolve a value import without its extension. Keys are never renamed: a clip is named after its key.
 */
import type { VoiceStyle, WorldStrings } from '../../ui/strings';

const uk = {
  // --- the start screen's subtitle: the name of this world (a key every world has, WORLD_OWN in src/ui/strings.ts)
  subtitle: 'Королівство фей',
  intro: 'Привіт{, name}! Ми в Королівстві фей. Кристал світла розбився на пʼять уламків! Допоможеш їх зібрати?',
  // --- the tour of the world on the first entry (WORLD-11): the cat's one line while the camera flies
  tour: 'Подивись, яке гарне Королівство фей! Тут ставок, замок і чарівні галявини. Ходімо гуляти!',
  // --- «своё» before the glade (./early-bed.ts): the bed by the wicket - the cat's seed, its sprout, the rabbit; its button
  fairy_bed_seed: 'Тримай насінинку! Посади її біля хвіртки — виросте морквинка, і прибіжить кролик!', fairy_bed_sprout: 'Дивись, зійшла морквинка!', fairy_bed_rabbit: 'Морква достигла — і прибіг кролик!', fairy_bed_plant: 'Посадити',
  // --- the round door in the castle's wall (./castle-door.ts): the cat's three lines, the two buttons (not spoken)
  castle_door_see: 'Дивись, у стіні замку — круглі дверцята!', castle_door_opened: 'Дверцята розкрилися, мов квітка! А всередині — ліхтарик.',
  castle_lights: 'Тепер увечері замок світитиметься ліхтариками!', castle_door_open: 'Відчинити', castle_lantern_light: 'Запалити',
  count_hint: 'Торкайся кожного метелика, і ми порахуємо разом.',
  pick_number: 'Скільки метеликів? Обери число.',
  chest: 'Ого, таємна скриня! У ній зірочки!', crystal_name: 'Кристал світла',
  // --- the two other secrets (PLAY-10, ./secrets.ts): the glade behind the waterfall, the fairy house and its room
  secret_glade: 'Таємна галявина за водоспадом! Тут ростуть чарівні квіти.',
  secret_house: 'Це скринька феї з музикою! Дякую, що завітала.',
  house_in: 'Зайти', house_out: 'Вийти', house_look: 'Роздивитися', to_tree: 'До Дерева',
  // --- the singing stones of the glade (PLAY-62, ./stones.ts): the action button by a stone (not spoken)
  fairy_stone_knock: '🎵 Постукай',
  // --- the parts hidden in the world (WORLD-08, ./parts.ts): where the fox and the mushroom king left their shards
  fox_part_hint: 'Мій уламок я сховала за водоспадом, на таємній галявині. Знайдеш?',
  mushking_part_hint: 'Мій уламок лежить на полиці в будиночку феї біля криниці.',
  // --- the drawing of the fairies (PLAY-50, ./drawing.ts): the cat once it is found behind the waterfall
  drawing_find: 'Дерево з двома стовбурами, а грибочки з одного боку. Пошукай його в долині!',
  // --- the niche of the two halves of a little key (PLAY-56, ./niche.ts): the cat's words, the action button
  niche_half: 'Половинка ключика! А де друга?',
  niche_open: 'Ключик цілий — ніша відчинилась!',
  niche_take: 'Підняти', niche_put: 'Вставити',
  // --- the wand of the fireflies (PLAY-57, ./firefly.ts): the cat's words as it is given, the action button at a hidden sign
  firefly_gift: 'Світлячки дарують тобі паличку!',
  firefly_hint: 'Посвіти, де темно.',
  firefly_shine: 'Посвітити',
  free: 'Гуляй королівством! Тут ще багато таємниць.',
  // --- the way to the Great Tree (./tree-way.ts, R28, R29): after the finale the first time; the cat while she has not been there
  go_tree: 'Ходімо до Великого Дерева!', tree_calls: 'Велике Дерево кличе! Біжи за іскорками до арки.',
  // --- the story
  unicorn_hi: 'Мої метелики розлетілися! Допоможи їх порахувати.',
  fox_hi: 'Привіт! Я лисичка. Розгадаєш мої хитрі загадки?',
  mushking_hi: 'Я Грибний Король. Допоможи навести лад у моєму лісі!',
  deer_hi: 'Мої зірочки сховалися в траві. Знайдеш їх?',
  queen_hi: 'Вітаю, Хранителько! Останній уламок у мене. Пройди моє випробування.',
  // --- each asks its own story (item 1 of 2026-12-11, src/s3/resident-tales.ts)
  // --- the trades of the characters (PLAY-28, ./trade.ts): an ask of its own finds, the far ask, the thanks
  unicorn_trade_ask: 'Поміняємося? Я дуже люблю знахідки з галявин!',
  unicorn_trade_far: 'Золоте перо з Великого Дерева! Так хочу на нього подивитися!',
  unicorn_trade_thanks: 'Дякую! Тримай подарунок від мене.',
  fox_trade_ask: 'Я все збираю на зиму! Поміняєшся зі мною?',
  fox_trade_far: 'Кажуть, у Великого Дерева є золоті пера. Ой, як хочеться хоч одне!',
  fox_trade_thanks: 'Чудово! Тримай подарунок від лисички.',
  mushking_trade_ask: 'Для королівського супу бракує знахідок. Поміняємося?',
  mushking_trade_far: 'У моєму королівстві немає золотих пер. Принесеш їх із Великого Дерева?',
  mushking_trade_thanks: 'Королівська подяка! Ось твій подарунок.',
  deer_trade_ask: 'Я знаю ціну кожній знахідці. Поміняємося?',
  deer_trade_far: 'Золоте перо Великого Дерева — справжнє диво. Покажеш мені?',
  deer_trade_thanks: 'Дякую тобі! Нехай подарунок тебе радує.',
  queen_trade_ask: 'Феям потрібні знахідки для балу. Поміняємося?',
  queen_trade_far: 'Кажуть, перо Великого Дерева світиться золотом. Принесеш мені одне?',
  queen_trade_thanks: 'Дякую, моя люба! Цей подарунок — для тебе.',
  npc_done: 'Дякую тобі! Тримай уламок Кристала світла!',
  t_stars: 'Знайди пʼять зірочок, що сховалися поруч!',
  shard_title: 'Уламок кристала!', shard_text: '{n} з 5', all_shards: 'Усі уламки в нас! Віднесімо їх до альтанки біля ставка.',
  final_title: 'Кристал світла сяє!', final_text: 'Ти повернула магію Королівству фей!',
  // --- the cut-scenes (WORLD-13, ./story.ts): the cat's line of each frame; the names of the scenes in the book (not spoken)
  story_intro_1: 'Це Королівство фей. Тут усе сяє завдяки Кристалу світла.',
  story_intro_2: 'Ой! Кристал розлетівся на пʼять уламків, і чари почали тьмяніти.',
  story_intro_3: 'Не сумуй! Уламки бережуть пʼятеро друзів. Кожен чекає на допомогу.',
  story_intro_4: 'А ось і ти, Хранителько! Я твій кіт-помічник, я буду поруч.',
  story_intro_5: 'Ходімо збирати уламки! Біжи за іскорками — вони покажуть дорогу.',
  story_crystal_1: 'Ми зібрали всі уламки! Дивись, як вони сяють над ставком.',
  story_crystal_2: 'Уламки зʼєдналися! Кристал світла знову цілий і сяє.',
  story_crystal_3: 'Королівство знову розквітло! А вдалині на нас чекає Велике Древо.',
  story_intro: 'Початок історії', story_crystal: 'Кристал світла повернувся',
  // --- the book
  col_shards: 'Уламки кристала', col_chest: 'Таємна скриня',
  // --- the unicorn and the fifth butterfly (./caterpillar-play.ts; the customer's «тексты - ок», 2026-12-07): the action
  // buttons by the fifth flower and by a branch, the unicorn's words of its three days, and of a meeting again after it
  cat_leaf: '🍃 Підстав листочок', cat_branch: '🌿 Посади тут',
  unicorn_cat_hi: 'Я приготував пʼять квіток для метеликів. Прилетіли чотири, а на пʼятій — гусінь! Я їй уже двічі показав, як махати крилами.',
  unicorn_cat_where: 'Ой, вона на листочку! Знайдімо їй тиху гілочку — біля ставка чи біля альтанки?',
  unicorn_cat_branch: 'Тут їй затишно. Приходь завтра — подивимось, що буде!',
  unicorn_cocoon: 'Тсс… На гілочці тепер лялечка. Вона спить і росте. Ходжу навшпиньки!',
  unicorn_butterfly: 'Ой! Сів мені на ніс… А я ж думав, ти забув, куди летіти!',
  unicorn_again_butterfly: 'Мій пʼятий метелик тепер щоранку прилітає до мене. Дякую, що допомогла йому!',
  // --- the queen and the suspiciously important stump (./crown-play.ts; the customer's «по королеве - годится», 2026-12-07):
  // the action buttons for her crown, the queen's hide-and-seek, the fox's bows, the deer's walk, the cat's word since
  crown_stump: '👑 На пеньок', crown_horns: '👑 Підстав роги',
  // --- the star flower (./star-flower-play.ts): the buttons by it (not spoken)
  flower_go: '🌸 Летіти', flower_go_paid: '🌸 Летіти · 5 ⭐', flower_short: 'Треба 5 ⭐',
  queen_hide_ask: 'Пограймо в хованки? Тільки щойно я визирну з-за куща — усі вклоняються. Я вже триста років жодного разу не виграла!',
  queen_crown_give: 'Потримай мою корону, Хранителько. Тільки куди б її подіти?',
  fox_stump_bow: 'Доброго дня, Ваша Величносте! Ви сьогодні якась… деревʼяна.',
  deer_crown: 'Корона на рогах? Що ж, прогуляюся по-королівськи.',
  fox_deer_bow: 'Ваша Величносте, зачекайте! Уклін! І ще уклін!',
  deer_crown_off: 'Роги — не поличка. Нехай корона полежить на пеньку.',
  queen_count: 'Раз, два, три — шукай!',
  queen_giggle: 'Хі-хі-хі! Ой… це я сама себе видала.',
  queen_won: 'Найкращі хованки за триста років! Ніхто жодного разу не вклонився.',
  fairy_crown_stump: 'Корона на пеньку… Королева знову десь сховалася!',
  // --- the feast of the lanterns at the pond (./lanterns.ts): the action button by the basket (not spoken), the cat's words
  lanterns_send: '🏮 Запустити',
  lanterns_call: 'Сьогодні Свято ліхтариків! Ходімо до ставка — там кошик із ліхтариками.',
  lanterns_first: 'Дивись, як високо полетів! Запусти ще.',
  lanterns_lotus: 'Торкнися ставка — і на ньому засвітиться вогник.',
  lanterns_ask: 'Скільки ліхтариків у небі? Порахуй!',
  lanterns_all: 'Сім ліхтариків у небі! Гарне свято вийшло.',
  // --- the errands of the day after the finale (src/game/errand-play.ts, the list in ./index.ts ERRANDS)
  queen_errand_wreath: 'Віднеси цей віночок Єдинорогові, будь ласка!',
  unicorn_errand_wreath_thx: 'Який гарний віночок! Дякую!',
  fox_errand_berries: 'Збери мені три ягідки біля ставка!',
  fox_errand_berries_thx: 'Ням-ням! Дякую тобі, подружко!',
  fox_jam: 'Памʼятаєш ягідки? Ось варення!',
  mushking_errand_basket: 'Однеси Оленю кошик грибів!',
  deer_errand_basket_thx: 'Гриби від короля? Дякую!',
  deer_errand_bell: 'Знайди мій дзвіночок біля метеликів!',
  deer_errand_bell_thx: 'Дзень-дзелень! Ось він! Дякую!',
};

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.

/** The lines of this world the game speaks, with the intonation of their recording (as `SPOKEN` in src/ui/strings.ts). */
const spoken = {
  intro: 'joy', tour: 'joy', castle_door_see: 'joy', castle_door_opened: 'joy', castle_lights: 'joy', fairy_bed_seed: 'warm', fairy_bed_sprout: 'joy', fairy_bed_rabbit: 'joy', chest: 'joy', free: 'warm', go_tree: 'joy', tree_calls: 'warm', secret_glade: 'joy', secret_house: 'warm', fox_part_hint: 'warm', mushking_part_hint: 'warm', drawing_find: 'warm', niche_half: 'joy', niche_open: 'joy', firefly_gift: 'joy', firefly_hint: 'warm',
  unicorn_hi: 'warm', fox_hi: 'warm', mushking_hi: 'warm', deer_hi: 'warm', queen_hi: 'warm',
  unicorn_trade_ask: 'warm', unicorn_trade_far: 'joy', unicorn_trade_thanks: 'joy', fox_trade_ask: 'warm', fox_trade_far: 'joy', fox_trade_thanks: 'joy',
  mushking_trade_ask: 'warm', mushking_trade_far: 'warm', mushking_trade_thanks: 'joy', deer_trade_ask: 'warm', deer_trade_far: 'warm', deer_trade_thanks: 'warm',
  queen_trade_ask: 'warm', queen_trade_far: 'warm', queen_trade_thanks: 'joy',
  npc_done: 'joy', t_stars: 'warm', all_shards: 'joy', final_text: 'joy',
  story_intro_1: 'warm', story_intro_2: 'calm', story_intro_3: 'warm', story_intro_4: 'joy', story_intro_5: 'joy',
  story_crystal_1: 'warm', story_crystal_2: 'joy', story_crystal_3: 'joy',
  unicorn_cat_hi: 'warm', unicorn_cat_where: 'joy', unicorn_cat_branch: 'warm', unicorn_cocoon: 'calm', unicorn_butterfly: 'joy', unicorn_again_butterfly: 'warm',
  queen_hide_ask: 'warm', queen_crown_give: 'joy', fox_stump_bow: 'joy', deer_crown: 'warm', fox_deer_bow: 'joy', deer_crown_off: 'warm',
  queen_count: 'joy', queen_giggle: 'joy', queen_won: 'joy', fairy_crown_stump: 'warm',
  lanterns_call: 'joy', lanterns_first: 'joy', lanterns_lotus: 'warm', lanterns_ask: 'warm', lanterns_all: 'joy',
  queen_errand_wreath: 'warm', unicorn_errand_wreath_thx: 'joy', fox_errand_berries: 'joy', fox_errand_berries_thx: 'joy', fox_jam: 'joy', mushking_errand_basket: 'warm', deer_errand_basket_thx: 'warm', deer_errand_bell: 'warm', deer_errand_bell_thx: 'joy',
} as const satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

export const strings = { id: 'fairy', table: { uk }, spoken } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { fairy: typeof strings }
}
