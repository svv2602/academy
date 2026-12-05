/**
 * The texts of the hub, the Great Tree (./index.ts, docs/worlds/hub.md). It speaks lines of its own: the cat's on
 * the tour (R34), its word with nothing new (./index.ts hubLeft) by a sleeping arch and as she takes the find of the day, their clips in voice/hub/ - part of the installation, precached with the core.
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `hub_`: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 *
 * A world's words are found by their names, with no code of their own: hub_<world>_wake is said by its arch waking,
 * hub_<world>_home and hub_<world>_after as she comes in once that world is done (./index.ts `worldWord`). A line put
 * here for anything else must not have such a name - it would start to be said by itself.
 */
import type { WorldStrings } from '../../ui/strings';

const uk = { subtitle: 'Велике Дерево', hub_title: 'Велике Дерево', hub_count: '{n} з 5',
  // the cat on the tour of the first entry (./flyover-path.ts, R34)
  // the cat with nothing new in the hub: on a tap, and as she comes in (./index.ts hubLeft)
  hub_asleep: 'Інші світи ще сплять. Повернемося до фей?',
  hub_cauldron_call: 'У котлі вистачає на зілля! Зваримо?',
  // the garden by the Tree (part C3 of the cauldron): ripe, planted, gathered whole
  hub_garden_ripe: 'У саду щось достигло! Ходімо зберемо.', hub_garden_planted: 'Посадили! Завтра проросте.', hub_garden_all: 'Усе зібрала! Грядка посіється знову сама.',
  // the cat by a sleeping arch (./index.ts, portals.ts sleepingToSpeakOf)
  hub_sleeping: 'Цей світ ще спить. Він прокинеться згодом!',
  // the cat by a dozing arch (the explorer's key, PLAY-36): the world before it done, not half explored (./index.ts dozeKey)
  hub_doze_fairy: 'Арка ще дрімає — давай ще трохи дослідимо Королівство фей!',
  hub_doze_forest: 'Арка ще дрімає — давай ще трохи дослідимо Зачарований ліс!',
  hub_doze_sea: 'Арка ще дрімає — давай ще трохи дослідимо Підводне королівство!',
  hub_doze_sweet: 'Арка ще дрімає — давай ще трохи дослідимо Солодку країну!',
  // the cat as she takes a feather of the Great Tree's bird, the hub's find of the day (R38)
  hub_feather: 'Це перо птаха з Великого Дерева! Завтра тут знайдеться ще одне.',
  hub_tour: 'Це Велике Дерево! Світло Кристала вже тут. Але дивись: ще чотири гнізда порожні. Їхні світи поки сплять.',
  // the cat after the forest (docs/worlds/world-2.md, the draft of 2026-11-15): its portal awake, its Emerald home, the tree in bloom
  hub_forest_wake: 'Чуєш? Портал до лісу прокинувся! Біжи за іскорками.',
  hub_forest_home: 'Смарагд мудрості вдома! Дивись, на Дереві розквітли квіти.',
  hub_forest_after: 'Дерево стало веселішим. Світлячки прилетіли! А нас кличе новий портал.',
  // the cat after the sea (docs/worlds/world-3.md, the draft of 2026-11-18): its portal awake, its pearl home, the tree grown
  hub_sea_wake: 'Чуєш, як шумлять хвилі? Прокинувся портал до моря!',
  hub_sea_home: 'Перлина глибин удома! Дивись, ще одне гніздо засяяло.',
  hub_sea_after: 'Крона стала густішою, а біля коріння виросли грибочки!',
  // the cat after the Sweet Land (docs/worlds/world-4.md, the draft of 2026-11-18): its portal awake, its ruby home, the tree lit
  hub_sweet_wake: 'Чуєш, як пахне ваніллю? Прокинувся портал до Солодкої країни!',
  hub_sweet_home: 'Рубін радості вдома! Ще одне гніздо сяє.',
  hub_sweet_after: 'На гілках засвітилися плоди-ліхтарики, а пташки співають!',
  // Zheleyka hops her dance of the Sweet Land at the ring of mushrooms (PLAY-53, ./ring-play.ts dancePlay)
  hub_pet_dance: 'Желейка памʼятає ваш танець!',
  // the cat after the Sky Islands (docs/worlds/world-5.md, the draft of 2026-11-18): their portal awake, the Star of Time
  // home (the world's last line before the final chapter of the Tree, WORLD-06; no "after" line of its own)
  hub_sky_wake: 'Дивись угору! Прокинувся портал до Небесних островів!',
  hub_sky_home: 'Зірка часу вдома! Усі гнізда Дерева сяють.',
  // the final chapter at the Tree (WORLD-06, ./final-play.ts; the texts of the plan the customer took as they are,
  // 2026-12-05): the cat as the residents come, as the Tree blooms, as the game goes on freely; each world's thanks by its
  // first, in its own voice (./voices.ts) - their keys hub_<who>_thanks, never hub_<world>_<word> (`worldWord` would say those).
  // The sea's and the Sweet Land's are Bulk's and Tyanuchka's, not Khvylia's and Pastila's of the plan: four voices for
  // the five, no two in a row the same (the lead's decision of 2026-12-05) - their texts as the plan's
  hub_final_gather: 'Дивись! Друзі з усіх світів прийшли до Дерева!',
  hub_final_bloom: 'Дерево розквітає! Це ти повернула світло всім пʼятьом світам.',
  hub_queen_thanks: 'Дякуємо тобі від усього Королівства фей!',
  hub_mudrena_thanks: 'Ліс дякує тобі, розумнице!',
  hub_bulk_thanks: 'Море співає для тебе!',
  hub_tyanuchka_thanks: 'Солодка країна святкує разом з тобою!',
  hub_lazur_thanks: 'Небесні острови сяють для тебе!',
  hub_final_free: 'Тепер усі світи відкриті. Грай, де хочеш, — друзі чекають!',
};

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.
const ru: Record<keyof typeof uk, string> = { subtitle: 'Великое Древо', hub_title: 'Великое Древо', hub_count: '{n} из 5',
  hub_asleep: 'Другие миры ещё спят. Вернёмся к феям?',
  hub_cauldron_call: 'На зелье в котле хватает! Сварим?',
  hub_garden_ripe: 'В саду что-то поспело! Пойдём соберём.', hub_garden_planted: 'Посадили! Завтра прорастёт.', hub_garden_all: 'Всё собрала! Грядка посеется снова сама.',
  hub_sleeping: 'Этот мир ещё спит. Он проснётся позже!',
  hub_doze_fairy: 'Арка ещё дремлет — давай ещё немного исследуем Королевство фей!',
  hub_doze_forest: 'Арка ещё дремлет — давай ещё немного исследуем Зачарованный лес!',
  hub_doze_sea: 'Арка ещё дремлет — давай ещё немного исследуем Подводное королевство!',
  hub_doze_sweet: 'Арка ещё дремлет — давай ещё немного исследуем Сладкую страну!',
  hub_feather: 'Это перо птицы с Великого Древа! Завтра здесь найдётся ещё одно.',
  hub_tour: 'Это Великое Древо! Свет Кристалла уже здесь. Но смотри: ещё четыре гнезда пустые. Их миры пока спят.',
  hub_forest_wake: 'Слышишь? Портал в лес проснулся! Беги за искорками.',
  hub_forest_home: 'Изумруд мудрости дома! Смотри, на Древе распустились цветы.',
  hub_forest_after: 'Древо повеселело. Светлячки прилетели! А нас зовёт новый портал.',
  hub_sea_wake: 'Слышишь, как шумят волны? Проснулся портал к морю!',
  hub_sea_home: 'Жемчужина глубин дома! Смотри, ещё одно гнездо засияло.',
  hub_sea_after: 'Крона стала гуще, а у корней выросли грибочки!',
  hub_sweet_wake: 'Чувствуешь, как пахнет ванилью? Проснулся портал в Сладкую страну!',
  hub_sweet_home: 'Рубин радости дома! Ещё одно гнездо сияет.',
  hub_sweet_after: 'На ветках засветились плоды-фонарики, а птицы поют!',
  hub_pet_dance: 'Желейка помнит ваш танец!',
  hub_sky_wake: 'Смотри вверх! Проснулся портал к Небесным островам!',
  hub_sky_home: 'Звезда времени дома! Все гнёзда Древа сияют.',
  hub_final_gather: 'Смотри! Друзья из всех миров пришли к Древу!',
  hub_final_bloom: 'Древо расцветает! Это ты вернула свет всем пяти мирам.',
  hub_queen_thanks: 'Спасибо тебе от всего Королевства фей!',
  hub_mudrena_thanks: 'Лес благодарит тебя, умница!',
  hub_bulk_thanks: 'Море поёт для тебя!',
  hub_tyanuchka_thanks: 'Сладкая страна празднует вместе с тобой!',
  hub_lazur_thanks: 'Небесные острова сияют для тебя!',
  hub_final_free: 'Теперь все миры открыты. Играй, где хочешь, — друзья ждут!',
};

export const strings = { id: 'hub', table: { uk, ru }, spoken: { hub_tour: 'joy', hub_feather: 'joy', hub_asleep: 'warm', hub_cauldron_call: 'joy', hub_garden_ripe: 'joy', hub_garden_planted: 'warm', hub_garden_all: 'joy', hub_sleeping: 'warm', hub_doze_fairy: 'warm', hub_doze_forest: 'warm', hub_doze_sea: 'warm', hub_doze_sweet: 'warm', hub_forest_wake: 'joy', hub_forest_home: 'joy', hub_forest_after: 'warm', hub_sea_wake: 'joy', hub_sea_home: 'joy', hub_sea_after: 'warm', hub_sweet_wake: 'joy', hub_sweet_home: 'joy', hub_sweet_after: 'warm', hub_pet_dance: 'joy', hub_sky_wake: 'joy', hub_sky_home: 'joy',
  hub_final_gather: 'joy', hub_final_bloom: 'joy', hub_queen_thanks: 'joy', hub_mudrena_thanks: 'joy', hub_bulk_thanks: 'joy', hub_tyanuchka_thanks: 'joy', hub_lazur_thanks: 'joy', hub_final_free: 'warm' } } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { hub: typeof strings }
}
