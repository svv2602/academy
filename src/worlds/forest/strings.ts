/**
 * The texts of the Enchanted Forest (./index.ts, WORLD-02). Its own lines (docs/worlds/world-2.md, the draft of
 * 2026-11-15 checked against the world as it is now) are listed in `spoken`: the cat's under `forest_*`, each
 * character's under `<id>_*` (./voices.ts says who speaks with which voice). Not recorded yet: the customer's word on
 * the recording (2026-11-22) waits for the count of the lines.
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `forest_` or a character's id: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { VoiceStyle, WorldStrings } from '../../ui/strings';

const uk = { subtitle: 'Зачарований ліс', forest_to_tree: 'До Дерева', forest_listen: 'Послухати', forest_hollow: 'Дупло', forest_out: 'Вийти', forest_story_title_intro: 'Початок історії лісу', forest_story_title_emerald: 'Смарагд мудрості повернувся', forest_part: 'Листочок-смарагд!', forest_count: '{n} з 5', forest_nuts: 'Шукай горішки за слідами! 🌰 {n} з {of}', forest_maze: 'Йди стежкою, де візерунок триває! 🦔 {n} з {of}',
  // the cat's lines heard only in this world, in its voice (moved out of the core's voice 2026-12-04): the reminder of
  // the potion its resident spoke of (src/game/explore-lead.ts) and Pip's command of its place (src/game/pip-world.ts)
  remember_mudrena: 'Пам\'ятаєш, Мудрена казала про зілля бульбашок? Тепер можна зварити!',
  pip_cat_go_mushroom: 'Піп просить: знайди великий гриб!',
  // --- the forest's own lines: the cut-scenes (WORLD-13) and the tour (WORLD-11), the cat's
  forest_story_intro_1: 'Далеко за порталом є Зачарований ліс. Та він міцно заснув.',
  forest_story_intro_2: 'Смарагд мудрості розсипався на листочки. І дерева забули слова.',
  forest_story_intro_3: 'Знайдімо всі листочки, і ліс знову заговорить!',
  forest_story_back_1: 'Листочки злетілися до Старого Дуба. Смарагд знову цілий!',
  forest_story_back_2: 'Ліс прокинувся! Дерева знову вміють говорити.',
  forest_story_back_3: 'Віднесімо Смарагд мудрості додому, до Великого Дерева.',
  forest_flyover: 'Ось і Зачарований ліс! Бачиш Старий Дуб? Його видно звідусіль.',
  // --- the characters: a greeting, a line before each step of the chain (in the order of ./index.ts FRIENDS), the
  // thanks with the leaf, two words of a meeting again
  borovik_hi: 'Ой, гостя! Я Боровик. Тільки по моїх грибочках не топчися!',
  borovik_t1: 'Хто ж так гриби складає? Порахуй-но, скільки їх у кошику.',
  borovik_t3: 'А тепер розклади все по місцях. Люблю, коли лад!',
  borovik_t4: 'Вітер розкидав мою картинку! Допоможеш скласти?',
  borovik_done: 'Ох і молодчина! Тримай листочок-смарагд. Бережи, не загуби!',
  borovik_again_1: 'Знову ти? Ну заходь, заходь. У мене тепер чистота!',
  borovik_again_2: 'Бурчу, бурчу, а сам радий тебе бачити. Хе-хе!',
  mudrena_hi: 'У-ху… Хто це прийшов на мою поляну? Відгадаєш мої загадки?',
  mudrena_t1: 'У лісі все ходить по колу. Що прийде наступним?',
  mudrena_t2: 'До мого дупла ведуть грибні сходинки. Та одна загубилася.',
  mudrena_t3: 'Не поспішай, подивись уважно: де більше, а де менше?',
  mudrena_done: 'Ти розгадала й мою найхитрішу загадку! Цей листочок — тобі. У-ху.',
  mudrena_hint: 'Те, що шукаєш, спить там, де сплю я. У-ху.',
  mudrena_owlet_ask: 'Моє совеня кудись побігло до білчиного гаю. Пригледиш за малим?',
  mudrena_again_1: 'У-ху… Загадка: хто в лісі найуважніший? Відповідь — ти.',
  mudrena_again_2: 'Ліс тихий, і я тиха. Посидь зі мною трішечки.',
  shustrik_hi: 'Ой-ой-ой! Привіт! Я Шустрик. Я знову все погубив!',
  shustrik_t1: 'Мої горішки! Ходімо по слідах — вони приведуть до схованки!',
  shustrik_t2: 'У мої запаси щось чуже затесалося. Що тут зайве?',
  shustrik_t3: 'Я склав усе парами… і забув, де що. Допоможеш?',
  shustrik_done: 'Ура, усе знайшлося! І листочок-смарагд! Тримай, поки я не загубив.',
  shustrik_again_1: 'Привіт-привіт! Я нічого не загубив! Ну… майже нічого.',
  shustrik_again_2: 'Знову ти! Пострибаємо по гілках? Ой, ти ж не білочка.',
  yasen_hi: 'Ох… я… дерево. Я… Ясен. Слова… розбіглися…',
  yasen_t1: 'Я… памʼятаю… поляну. Але… іншою. Що… змінилося?',
  yasen_t2: 'Уже краще… Я пригадую більше. Запамʼятовуй разом зі мною.',
  yasen_t3: 'Слова повертаються! Допоможи скласти разом — і я згадаю все.',
  yasen_done: 'Я знову говорю, як колись! Дякую. Візьми листочок-смарагд із моїх гілок.',
  yasen_again_1: 'Тепер я не мовчу ані хвилинки. Чуєш, як шелестить? Це ми розмовляємо!',
  yasen_again_2: 'Поглянь на мою поляну. Тепер я памʼятаю кожну квіточку.',
  kolyuchka_hi: 'Пирх! Привіт! Я Колючка. Знаю тут кожнісіньку стежинку!',
  kolyuchka_t1: 'Я ніс яблучка на колючках, а дехто впав. Скільки лишилося?',
  kolyuchka_t2: 'Мої камінці розкотилися! Постав їх по порядку, від найменшого.',
  kolyuchka_t3: 'Ходімо в лабіринт! Стежки заплуталися, але ми впораємося.',
  kolyuchka_done: 'Ти справжня слідопитка! Дивись, ось і листочок!',
  kolyuchka_again_1: 'Пирх-пирх! Хочеш, покажу ще одну таємну стежинку?',
  kolyuchka_again_2: 'Ти вже знаєш ліс, як я! Ну, майже як я.',
  // --- the trades of the characters (PLAY-28, ./trade.ts): an ask of the forest's finds, the far ask, the thanks
  borovik_trade_ask: 'Шишки й ягідки — для ладу в коморі. Поміняємося?',
  borovik_trade_far: 'Кажуть, у Королівстві фей ростуть чарівні грибочки. Принесеш мені?',
  borovik_trade_thanks: 'Ото лад! Тримай подарунок від старого Боровика.',
  mudrena_trade_ask: 'У-ху. Знахідки лісу бувають мудрими. Поміняємося?',
  mudrena_trade_far: 'Золоте перо Великого Древа… Я так давно мрію його побачити.',
  mudrena_trade_thanks: 'Дякую, люба. Це тобі від мене. У-ху.',
  // the cauldron made more seen, part C2 (the customer's word of 2026-11-28): a world's potion asked by its character
  mudrena_potion_hint: 'У-ху. Кажуть, у морі варять зілля бульбашок. От би мені таке…',
  mudrena_potion_ask: 'У-ху. Хочу політати в бульбашці над лісом. Звариш мені зілля бульбашок?',
  mudrena_potion_thanks: 'Яка чудова бульбашка! Дякую, люба. У-ху.',
  shustrik_trade_ask: 'Шишки! Ягідки! Я все ховаю на зиму. Поміняємося?',
  shustrik_trade_far: 'А в Королівстві фей є жолуді? Ой, як хочу хоч два!',
  shustrik_trade_thanks: 'Ура! Тримай подарунок, швидко-швидко!',
  yasen_trade_ask: 'Мої корені люблять шишки й ягоди. Поміняємося?',
  yasen_trade_far: 'Я ніколи не бачив метелика з Королівства фей.',
  yasen_trade_thanks: 'Дякую тобі. Хай мій подарунок тебе радує.',
  kolyuchka_trade_ask: 'На моїх голочках є місце для ягідок. Поміняємося?',
  kolyuchka_trade_far: 'Пірʼїнка з Королівства фей! От би приколоти її на голочки!',
  kolyuchka_trade_thanks: 'Хі-хі! Тримай подарунок від Колючки.',
  // --- the leaves found in the world (WORLD-08), the cat's
  forest_leaf_hollow: 'Ось він, листочок у дуплі! Мудрена загадала — ти відгадала.',
  forest_leaf_maze: 'Ось і листочок у кінці лабіринту! Колючка не підвів.',
  // --- the tasks in the world: the maze (WORLD-14), the tracks (WORLD-15), the steps (WORLD-16), the differences (LEARN-18)
  forest_maze_glow: 'Дивись, одна стежинка засвітилася. Підемо нею?',
  kolyuchka_maze_exit: 'Відпочинь! Я запамʼятаю, де ми зупинилися.',
  kolyuchka_maze_resume: 'Повертаємося туди, де зупинилися. Уперед!',
  shustrik_tracks_found_1: 'Знайшла! Ой, це ж мій горішок!',
  shustrik_tracks_found_2: 'Ще один! Ти чудово бачиш сліди.',
  shustrik_tracks_all: 'Слідочки скінчилися! Здається, усе знайшли.',
  // Shustrik's accidental forest (a story of a deed, 2026-12-07): his nuts sprout, she moves the one on the path; the
  // saplings; his walk with the hedgehog among them. The buttons are not spoken.
  shustrik_sprout_hi: 'Ой! З моїх схованок щось зелене стирчить… Здається, мій сніданок росте!',
  shustrik_sprout_path: 'А цей паросток — просто на стежці. Його ж затопчуть! Пересадиш?',
  shustrik_sprout_where: 'Обери місце, де світиться. Тільки не на стежці!',
  shustrik_saplings: 'Дивись, мої горішки стали деревцями! Я так і задумав. Майже.',
  shustrik_tour: 'Цей ліс ми виростили вдвох. Я відповідав за те, щоб забути горіхи.',
  kolyuchka_tour: 'Гарний ліс! І стежка вільна — я жодного разу не спіткнувся.',
  shustrik_again_grove: 'Мій ліс росте! Я в ньому вже двічі заблукав. Від радості.',
  forest_sprout_move: '🌱 Пересадити', forest_sprout_plant: '🌱 Посади тут',
  mudrena_steps_finish: 'Сходинки цілі. Піднімайся до мого дупла, у-ху!',
  yasen_diff_found: 'Так… так! Тепер… я пригадую.',
  // --- the secrets (PLAY-10) and the pet (PLAY-09), the cat's
  forest_secret_cave: 'Ого, за водоспадиком печера! А в ній скриня із зірочками!',
  forest_secret_bounce: 'Гриб-батут! Стрибни вище — що там на даху?',
  forest_secret_fireflies: 'Світлячки співають! Торкнися їх по черзі — почуєш пісеньку.',
  forest_secret_ring: 'Хі-хі, ти стала крихітною! Не бійся, зараз знову виростеш.',
  forest_secret_roots: 'Печерка під корінням! Дивись, як світяться грибочки.',
  forest_secret_hollow: 'Ми всередині дерева Шустрика! Скільки тут горішків!',
  forest_pet_found: 'Ось де совеня, під листям! Воно вже тупцяє до тебе.',
  forest_pet_follow: 'Совеня гулятиме з тобою лісом і біля Великого Дерева.',
  // --- the finale at the Old Oak: the cat's, and the trees together (the wise elder's voice, several takes over each other)
  forest_all_leaves: 'Усі листочки в нас! Несімо їх до Старого Дуба.',
  forest_emerald_whole: 'Листочки склалися докупи — Смарагд мудрості знову цілий!',
  yasen_chorus: 'Дякуємо, Хранителько! Ліс памʼятає тебе!',
  forest_final_text: 'Ти повернула мудрість Зачарованому лісу!',
  forest_free: 'Гуляй лісом! Тут ще багато таємниць.',
  // the short adventure of a golden star with English off (src/game/star-trail.ts, PLAY-34): the cat names the place
  // of Pip's gift by its form of ./read-places.ts
  forest_trail_glade: 'Подивись біля галявини!',
  forest_trail_mushroom: 'Подивись біля гриба!',
  forest_trail_stream: 'Подивись біля струмка!',
  // the burrow by the owl's tree, the cauldron and back (PLAY-48, ./burrow.ts): the cat wonders at its blinking eyes, sends
  // her to it with the potion of the fireflies in her stock, and is glad when it lights
  forest_burrow_peek: 'Хто це блимає в темній норі? Світлячки б її освітили!',
  forest_burrow_bring: 'Зілля світлячків з тобою! Нора біля дерева Мудрени чекає.',
  forest_burrow_lit: 'Нора світиться! А в ній — ягідки для казана.',
  // hide-and-seek with the owlet in the squirrel grove (PLAY-60, ./owlet-play.ts): the cat asks, sends her looking,
  // answers «Подай знак!» and is glad when it is found; the card's button and the action button
  forest_owlet_ask: 'Совеня хоче погратися в хованки! Пограємо?',
  forest_owlet_go: 'Заплющ очі! Совеня вже ховається…',
  forest_owlet_here: 'Чуєш? Ух-ух! Воно десь тут.',
  forest_owlet_found: 'Ось де воно сховалося! Знайшла!',
  forest_owlet_play: 'Грати', forest_owlet_sign: '📣 Подай знак!',
  // the world's wings, given by yasen for the potion and stars (src/game/world-wings.ts; the customer's «годятся» of 2026-12-08)
  yasen_wings_offer: 'Ох… крила… з листя. Принеси зілля світлячків… і двадцять зірочок.',
  yasen_wings_give: 'Тримай… листяні крила. У моєму лісі… вони піднімуть найвище.',
};

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.

/** The lines spoken, with the intonation of their recording. */
const spoken = {
  yasen_wings_offer: 'calm', yasen_wings_give: 'calm',
  remember_mudrena: 'warm',
  pip_cat_go_mushroom: 'warm',
  forest_story_intro_1: 'calm', forest_story_intro_2: 'calm', forest_story_intro_3: 'joy',
  forest_story_back_1: 'joy', forest_story_back_2: 'joy', forest_story_back_3: 'warm',
  forest_flyover: 'joy',
  borovik_hi: 'warm', borovik_t1: 'warm', borovik_t3: 'warm', borovik_t4: 'warm', borovik_done: 'joy', borovik_again_1: 'warm', borovik_again_2: 'joy',
  mudrena_hi: 'calm', mudrena_t1: 'calm', mudrena_t2: 'calm', mudrena_t3: 'calm', mudrena_done: 'warm', mudrena_hint: 'calm', mudrena_owlet_ask: 'warm',
  mudrena_again_1: 'joy', mudrena_again_2: 'calm',
  shustrik_hi: 'joy', shustrik_t1: 'joy', shustrik_t2: 'warm', shustrik_t3: 'warm', shustrik_done: 'joy', shustrik_again_1: 'joy', shustrik_again_2: 'joy',
  yasen_hi: 'calm', yasen_t1: 'calm', yasen_t2: 'calm', yasen_t3: 'warm', yasen_done: 'joy', yasen_again_1: 'joy', yasen_again_2: 'warm',
  kolyuchka_hi: 'joy', kolyuchka_t1: 'warm', kolyuchka_t2: 'warm', kolyuchka_t3: 'joy', kolyuchka_done: 'joy', kolyuchka_again_1: 'joy', kolyuchka_again_2: 'joy',
  forest_leaf_hollow: 'joy', forest_leaf_maze: 'joy',
  forest_maze_glow: 'warm', kolyuchka_maze_exit: 'warm', kolyuchka_maze_resume: 'warm',
  shustrik_tracks_found_1: 'joy', shustrik_tracks_found_2: 'joy', shustrik_tracks_all: 'joy',
  shustrik_sprout_hi: 'joy', shustrik_sprout_path: 'warm', shustrik_sprout_where: 'joy', shustrik_saplings: 'joy',
  shustrik_tour: 'warm', kolyuchka_tour: 'joy', shustrik_again_grove: 'joy',
  mudrena_steps_finish: 'joy', yasen_diff_found: 'joy',
  borovik_trade_ask: 'warm', borovik_trade_far: 'joy', borovik_trade_thanks: 'joy',
  mudrena_trade_ask: 'warm', mudrena_trade_far: 'joy', mudrena_trade_thanks: 'joy', mudrena_potion_hint: 'warm', mudrena_potion_ask: 'warm', mudrena_potion_thanks: 'joy',
  shustrik_trade_ask: 'warm', shustrik_trade_far: 'joy', shustrik_trade_thanks: 'joy',
  yasen_trade_ask: 'warm', yasen_trade_far: 'joy', yasen_trade_thanks: 'joy',
  kolyuchka_trade_ask: 'warm', kolyuchka_trade_far: 'joy', kolyuchka_trade_thanks: 'joy',
  forest_secret_cave: 'joy', forest_secret_bounce: 'joy', forest_secret_fireflies: 'warm', forest_secret_ring: 'joy',
  forest_secret_roots: 'joy', forest_secret_hollow: 'joy',
  forest_pet_found: 'joy', forest_pet_follow: 'warm',
  forest_all_leaves: 'joy', forest_emerald_whole: 'joy', yasen_chorus: 'joy', forest_final_text: 'joy', forest_free: 'warm',
  forest_trail_glade: 'warm', forest_trail_mushroom: 'warm', forest_trail_stream: 'warm',
  forest_burrow_peek: 'warm', forest_burrow_bring: 'warm', forest_burrow_lit: 'joy',
  forest_owlet_ask: 'joy', forest_owlet_go: 'joy', forest_owlet_here: 'warm', forest_owlet_found: 'joy',
} as const satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

export const strings = { id: 'forest', table: { uk }, spoken } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { forest: typeof strings }
}
