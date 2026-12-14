/**
 * The texts of the seasons of the worlds (WORLD-31, docs/worlds/seasons.md): the requests of a season and the cat's words
 * of a season come. They come with the pack of the seasons (./index.ts, brought apart from the installation as the pack
 * of the logic tasks is: the voice of the core is full) and join the shared table when it does (src/game/season-pack.ts).
 * Until the pack is here nothing of them is said: the worlds show their season all the same, the requests wait.
 *
 * A line a character says is in `cast`: it is recorded in that character's voice alone (src/ui/strings.ts
 * `recordingList`). Only `import type` here, like a world's strings.ts (tools/sync_phrases.mjs loads this file in Node).
 * Texts accepted by the customer on 2026-12-11 («ок, принимается»); those of the spring are not yet shown to them.
 */
import type { VoiceStyle } from '../ui/strings';
import type { PackStrings } from '../game/pack';

const uk = {
  // --- the winter of the Fairy Kingdom (step 1): the fox's snowman, the cat's word of the snow
  fox_snow_ask: 'Ура, сніг! Зліпімо сніговика? Клади грудки від найменшого числа — перша ляже внизу.',
  fox_snow_thanks: 'Який гарний сніговик вийшов! Дякую тобі!',
  fairy_winter: 'Дивись, у Королівстві фей випав сніг! Прийшла зима!',
  // --- the winter of the Underwater Kingdom: the cat's word of the ice, Iskorka's lanterns (src/worlds/sea/lanterns.ts)
  sea_winter_word: 'Дивись, угорі крига! У море прийшла зима!',
  sea_winter_ask: 'Під кригою темно. Запалімо вогники! Торкайся їх від найменшого числа.',
  sea_winter_thanks: 'Як гарно засяяло! Тепер і взимку видно дорогу. Дякую!',
  // --- the spring and the autumn of the Fairy Kingdom (part b): the cat's word of the season (customer 2026-12-12: «2 - записываем»)
  fairy_spring: 'Дивись, у Королівстві фей весна! Дерева цвітуть, а на лузі виросли тюльпани.',
  fairy_autumn: 'Ого, тут осінь! Листя жовте й руде, а біля стежки — гарбузи і сніп.',
  sea_spring_word: 'Весна прийшла й під воду! Дивись, скільки мальків!',
  sea_spring_ask: 'Бульк! Мальки так швидко плавають! Допоможи порахувати, скільки їх.',
  sea_spring_thanks: 'Бульк-бульк! Тепер жоден не загубиться. Дякую!',
  sea_summer_ask: 'Я зібрала мушлі у дві купки. Покажи, де їх більше.',
  sea_summer_more: 'А на скільки більше? Обери число.',
  sea_summer_thanks: 'Яка ти уважна, мила. Дякую!',
  sea_autumn_word: 'Ой, був шторм! Дивись, усе дно в мушлях і речах.',
  sea_autumn_ask: 'Клац! Шторм розкидав мої речі. Знайди їх, будь ласка!',
  sea_autumn_more: 'А скільки речей ще треба знайти?',
  sea_autumn_thanks: 'Оце порядок! Дякую тобі!',
  // --- the winter of the hub (step 2): the cat's word of the first star and of the carollers (src/worlds/hub/carols.ts)
  hub_first_star: 'Глянь на небо — засяяла перша зірка! На Святвечір вечеряти сідають, коли вона засяє.',
  hub_carols: 'Чуєш? Колядники йдуть із зіркою! Вони співають пісні-побажання.',
  hub_winter: 'Дивись, і в нас зима! Древо вкрилося снігом, а поруч засвітилася ялинка.',
  // --- the winter of the Sweet Land (step 4): Pastila's sugar snowflake - her ask is the task's own question too -, the
  // cat's word of the powder and its hints of the second half
  pastila_snow_ask: 'Ой, цукрова сніжинка розламалася навпіл! Знайди половинку, щоб вона стала цілою.',
  pastila_snow_thanks: 'Ціла сніжинка! Дякую, сонечко!',
  sweet_winter: 'Дивись, Солодку країну присипало цукровою пудрою!',
  sweet_snow_hint_1: 'Друга половинка має бути, як у дзеркалі.',
  sweet_snow_hint_2: 'Дивись, я покажу, як візерунок відбивається.',
  // --- the winter of the forest (step 4): Shustrik's «Сліди на снігу» (src/worlds/forest/winter-request.ts), the cat's word
  shustrik_snow_ask: 'Ой-ой! Я сховав горішки, а сніг усе замів! Піди моїми слідами — знайди їх!',
  shustrik_whose_ask: 'А тут ще чиїсь сліди. Не мої! Чиї це сліди?',
  shustrik_snow_thanks: 'Усі горішки знайшлися! Дякую! Тепер мені вистачить на всю зиму.',
  // --- the spring of the forest (step 5): Yasen's «Підсніжники» (src/worlds/forest/spring-request.ts), the cat's word
  yasen_snowdrops_ask: 'Навесні першими прокидаються підсніжники! Поглянь на мої галявинки.',
  yasen_snowdrops_thanks: 'Дякую! Які гарні підсніжники цієї весни!',
  forest_spring: 'Ліс прокинувся! Дерева цвітуть, а біля коріння — підсніжники.',
  forest_winter: 'Ліс під снігом! Подивись — на снігу видно сліди.',
  // --- the winter of the Sky Islands (step 4): Chirika's «Годівничка» (src/worlds/sky/winter-request.ts), the cat's word
  chirika_feed_ask: 'Цвірінь! Узимку пташкам голодно. Допоможи насипати зерна в годівничку!',
  chirika_feed_thanks: 'Тепер зернят вистачить усім пташкам! Цвірінь, дякую!',
  sky_winter: 'Острови вкрив сніг! А вночі над ними сяє північне сяйво.',
  // --- the autumn of the forest (step 7): Shustrik's «Жолуді» - his ask is the task's own question too, its first hint
  // his (the second the core's h2_tens) - and the cat's word
  shustrik_acorns_ask: 'Під дубом нападало жолудів! Я склав їх у коробочки по десять. Скільки жолудів тут усього?',
  shustrik_acorns_thanks: 'Дякую! Тепер у мене запас на всю осінь.',
  forest_acorns_hint_1: 'Спершу полічи коробочки: десять, двадцять, тридцять… А потім додай окремі жолуді.',
  forest_autumn: 'Осінь у лісі! Листя руде й жовте, а під дубом — жолуді.',
  // --- the summer of the forest: Kolyuchka's «Ягоди» (src/worlds/forest/summer-request.ts); no word of the cat in the summer
  kolyuchka_berries_ask: 'Пирх! Я назбирав суниць для своїх їжачат. Допоможи докласти ягідок у кошик!',
  kolyuchka_berries_thanks: 'Пирх! Тепер суниць вистачить усім моїм їжачатам. Дякую!',
  // --- the autumn of the Sky Islands (step 7): Mertsal's «Відліт птахів» (src/worlds/sky/autumn-request.ts), the cat's word
  mertsal_birds_ask: 'Пташки відлітають у вирій! Деякі сядуть перепочити на жердинку, а решта полетить далі.',
  mertsal_birds_q: 'Скільки пташок полетіло далі?',
  // --- the spring of the Sky Islands: Veterok's «Шпаківня» (src/worlds/sky/spring-request.ts), the cat's word
  veterok_birds_ask: 'Пташки повертаються з вирію! Спершу зграйка залетить у шпаківню, а потім прилетять ще.',
  veterok_birds_q: 'Скільки всього пташок прилетіло?',
  veterok_birds_thanks: 'Дякую! Тепер я знаю, скільки пташок повернулося додому!',
  sky_spring: 'Дивись, острови зазеленіли, і пташки повернулися! Прийшла весна!',
  // --- the summer of the Sky Islands: Lazur's «Повітряні змії» (src/worlds/sky/summer-request.ts); no word of the cat in the summer
  lazur_kite_ask: 'Мій повітряний змій без хвоста! Допоможи доплести бантики по порядку.',
  lazur_kite_thanks: 'Який гарний хвіст! Тепер змій полетить аж до хмар!',
  mertsal_birds_thanks: 'Правильно! Хай їм щастить у дорозі — навесні повернуться.',
  sky_autumn: 'Ого, крони на островах стали руді! Прийшла осінь!',
  // --- the amulet «Колесо року» (step 3): the Queen gives it, the cat tells of the stones (src/worlds/hub/amulet-gift.ts)
  queen_amulet: 'Зірка часу дарує тобі свій промінчик — амулет «Колесо року». Тепер ти сама обиратимеш пору року у світах!',
  hub_amulet: 'Біля кожної арки зʼявилися чотири камінці. Торкнись камінця, що світиться, — і світ зустріне тебе в його пору року!',
  // --- the spring of the Sweet Land (step 5): Polosatik's flower bed - his ask is the task's own question too -, the
  // cat's word of the blossom and its hints of the sorting
  polosatik_flowers_ask: 'Настала весна! Допоможи посадити льодяникові квіти: кожну — на свою клумбу.',
  polosatik_flowers_thanks: 'Яка гарна клумба вийшла! Дякую тобі!',
  sweet_spring: 'Дивись, у Солодкій країні зацвіли льодяники!',
  sweet_flowers_hint_1: 'Подивись на колір і на форму квітки.',
  sweet_flowers_hint_2: 'Спершу знайди клумби такого кольору, а потім — такої форми.',
  // --- the autumn of the Sweet Land (step 7): Tyanuchka's fair - his ask is the task's own question on his scales -, the
  // cat's word of the fair
  tyanuchka_fair_ask: 'Сьогодні ярмарок! Яка гиря врівноважить терези?',
  tyanuchka_fair_thanks: 'Рівно-рівно! Приходь ще на ярмарок!',
  sweet_autumn: 'Дивись, у Солодкій країні ярмарок: прапорці й кульки!',
  // --- the summer of the Sweet Land (step 6): Kakao's harvest - his ask is the task's own question too - and its hints of
  // the count by tens; the cat has no word of a summer
  kakao_harvest_ask: 'Жнива! У кожному снопі десять колосків. Скільки колосків тут усього?',
  kakao_harvest_thanks: 'Усе полічено! Буде борошно на пироги. Дякую!',
  sweet_harvest_hint_1: 'Спочатку полічи снопи десятками.',
  sweet_harvest_hint_2: 'Десять, двадцять, тридцять — а потім додай окремі колоски.',
  // --- the first world's spring, summer and autumn (src/worlds/fairy/year-requests.ts): the Queen's «Писанка» (the hints
  // the cat's of the Sweet Land's snowflake, sweet_snow_hint_1/2), the unicorn's «Вінок на Купала» at the pond, the
  // fawn's «Листя»
  queen_egg_ask: 'Весна прийшла! Я розписала писанку тільки наполовину. Знайди другу половинку візерунка — як у дзеркалі.',
  queen_egg_thanks: 'Яка гарна писанка вийшла! Подарую її рідним. Дякую тобі!',
  unicorn_wreath_ask: 'Сьогодні Купала! Сплетімо вінок і пустимо його на воду. Яка квітка буде наступною?',
  unicorn_wreath_thanks: 'Дивись, наш вінок пливе по воді! Дякую тобі!',
  fairy_wreath_hint_1: 'Подивись, як квіти йдуть по колу одна за одною.',
  fairy_wreath_hint_2: 'Назви квіти по черзі — і почуєш, яка буде наступна.',
  deer_leaves_ask: 'Осінь! Листочки падають. Допоможи покласти кожен листочок на свою купку.',
  deer_leaves_thanks: 'Які гарні купки листя! Тепер я можу в них стрибати! Дякую!',
  fairy_leaves_hint_1: 'Подивись на колір і на форму листочка.',
  fairy_leaves_hint_2: 'Спершу знайди купки такого кольору, а потім — такої форми.',
};

const spoken = {
  fox_snow_ask: 'joy', fox_snow_thanks: 'joy', fairy_winter: 'joy', sea_winter_word: 'joy', sea_winter_ask: 'joy', sea_winter_thanks: 'joy', sea_spring_word: 'joy', sea_spring_ask: 'joy', sea_spring_thanks: 'joy', sea_autumn_word: 'joy', sea_autumn_ask: 'joy', sea_autumn_more: 'warm', sea_autumn_thanks: 'joy', sea_summer_ask: 'warm', sea_summer_more: 'warm', sea_summer_thanks: 'warm', hub_first_star: 'warm', hub_carols: 'joy', queen_amulet: 'warm', hub_amulet: 'joy', hub_winter: 'joy', fairy_spring: 'joy', fairy_autumn: 'joy',
  pastila_snow_ask: 'joy', pastila_snow_thanks: 'joy', sweet_winter: 'joy', sweet_snow_hint_1: 'warm', sweet_snow_hint_2: 'warm',
  shustrik_snow_ask: 'joy', shustrik_whose_ask: 'joy', shustrik_snow_thanks: 'joy', forest_winter: 'joy',
  polosatik_flowers_ask: 'joy', polosatik_flowers_thanks: 'joy', sweet_spring: 'joy', sweet_flowers_hint_1: 'warm', sweet_flowers_hint_2: 'warm',
  tyanuchka_fair_ask: 'joy', tyanuchka_fair_thanks: 'joy', sweet_autumn: 'joy',
  kakao_harvest_ask: 'joy', kakao_harvest_thanks: 'joy', sweet_harvest_hint_1: 'warm', sweet_harvest_hint_2: 'warm',
  chirika_feed_ask: 'joy', chirika_feed_thanks: 'joy', sky_winter: 'joy',
  yasen_snowdrops_ask: 'warm', yasen_snowdrops_thanks: 'warm', forest_spring: 'joy', forest_autumn: 'joy',
  shustrik_acorns_ask: 'joy', shustrik_acorns_thanks: 'joy', forest_acorns_hint_1: 'warm',
  kolyuchka_berries_ask: 'joy', kolyuchka_berries_thanks: 'joy',
  mertsal_birds_ask: 'joy', mertsal_birds_q: 'warm', mertsal_birds_thanks: 'warm', sky_autumn: 'joy',
  veterok_birds_ask: 'joy', veterok_birds_q: 'warm', veterok_birds_thanks: 'joy', sky_spring: 'joy',
  lazur_kite_ask: 'warm', lazur_kite_thanks: 'joy',
  queen_egg_ask: 'warm', queen_egg_thanks: 'warm', unicorn_wreath_ask: 'joy', unicorn_wreath_thanks: 'joy', fairy_wreath_hint_1: 'warm', fairy_wreath_hint_2: 'warm',
  deer_leaves_ask: 'joy', deer_leaves_thanks: 'joy', fairy_leaves_hint_1: 'warm', fairy_leaves_hint_2: 'warm',
} as const satisfies Record<keyof typeof uk, VoiceStyle>;

/** The lines the residents say, each in its own voice. */
const cast = {
  fox_snow_ask: { world: 'fairy', who: 'fox' }, fox_snow_thanks: { world: 'fairy', who: 'fox' },
  pastila_snow_ask: { world: 'sweet', who: 'pastila' }, pastila_snow_thanks: { world: 'sweet', who: 'pastila' },
  sea_winter_ask: { world: 'sea', who: 'iskorka' }, sea_winter_thanks: { world: 'sea', who: 'iskorka' },
  shustrik_snow_ask: { world: 'forest', who: 'shustrik' }, shustrik_whose_ask: { world: 'forest', who: 'shustrik' },
  shustrik_snow_thanks: { world: 'forest', who: 'shustrik' },
  chirika_feed_ask: { world: 'sky', who: 'chirika' }, chirika_feed_thanks: { world: 'sky', who: 'chirika' },
  yasen_snowdrops_ask: { world: 'forest', who: 'yasen' }, yasen_snowdrops_thanks: { world: 'forest', who: 'yasen' },
  shustrik_acorns_ask: { world: 'forest', who: 'shustrik' }, shustrik_acorns_thanks: { world: 'forest', who: 'shustrik' },
  forest_acorns_hint_1: { world: 'forest', who: 'shustrik' },
  kolyuchka_berries_ask: { world: 'forest', who: 'kolyuchka' }, kolyuchka_berries_thanks: { world: 'forest', who: 'kolyuchka' },
  mertsal_birds_ask: { world: 'sky', who: 'mertsal' }, mertsal_birds_q: { world: 'sky', who: 'mertsal' }, mertsal_birds_thanks: { world: 'sky', who: 'mertsal' },
  veterok_birds_ask: { world: 'sky', who: 'veterok' }, veterok_birds_q: { world: 'sky', who: 'veterok' }, veterok_birds_thanks: { world: 'sky', who: 'veterok' },
  lazur_kite_ask: { world: 'sky', who: 'lazur' }, lazur_kite_thanks: { world: 'sky', who: 'lazur' },
  queen_amulet: { world: 'fairy', who: 'queen' },
  queen_egg_ask: { world: 'fairy', who: 'queen' }, queen_egg_thanks: { world: 'fairy', who: 'queen' },
  unicorn_wreath_ask: { world: 'fairy', who: 'unicorn' }, unicorn_wreath_thanks: { world: 'fairy', who: 'unicorn' },
  deer_leaves_ask: { world: 'fairy', who: 'deer' }, deer_leaves_thanks: { world: 'fairy', who: 'deer' },
  polosatik_flowers_ask: { world: 'sweet', who: 'polosatik' }, polosatik_flowers_thanks: { world: 'sweet', who: 'polosatik' },
  tyanuchka_fair_ask: { world: 'sweet', who: 'tyanuchka' }, tyanuchka_fair_thanks: { world: 'sweet', who: 'tyanuchka' },
  kakao_harvest_ask: { world: 'sweet', who: 'kakao' }, kakao_harvest_thanks: { world: 'sweet', who: 'kakao' },
  sea_spring_ask: { world: 'sea', who: 'bulk' }, sea_spring_thanks: { world: 'sea', who: 'bulk' },
  sea_summer_ask: { world: 'sea', who: 'khvylia' }, sea_summer_more: { world: 'sea', who: 'khvylia' }, sea_summer_thanks: { world: 'sea', who: 'khvylia' },
  sea_autumn_ask: { world: 'sea', who: 'kleshnya' }, sea_autumn_more: { world: 'sea', who: 'kleshnya' }, sea_autumn_thanks: { world: 'sea', who: 'kleshnya' },
} as const satisfies Partial<Record<keyof typeof uk, { world: string; who: string }>>;

/** A key of the pack's texts. */
export type SeasonsKey = keyof typeof uk;

export const strings = { id: 'seasons', table: { uk }, spoken, cast } satisfies PackStrings;
