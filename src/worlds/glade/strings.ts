/**
 * The texts of «Моя галявина» (WORLD-29, ./index.ts). No spoken line of its own yet: the cat's lines of the place come
 * with its voice (VOICE-19, the limit of 55 requests), recorded once in the end.
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `glade_`: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { WorldStrings } from '../../ui/strings';

const uk = { subtitle: 'Моя галявина', glade_title: 'Моя галявина', glade_home: 'Додому', glade_build: 'Будувати', glade_pick: 'Зібрати', glade_feed: 'Нагодувати', glade_plant: 'Посадити', glade_hello_1: 'Це твоя галявина! Тут можна будувати й вирощувати все, що забажаєш.', glade_hello_2: 'Підійди до ділянки й натисни «Будувати».', glade_first_piece: 'Перша деталь стоїть! Будуймо далі.', glade_door: 'Є двері! Тепер можна зайти досередини.', glade_roof: 'Над будиночком сам виріс дах. Як затишно!', glade_first_bed: 'Грядка готова! Посадимо насінинку.', glade_sprout: 'Дивись, зійшло! Завтра підросте ще.', glade_ripe: 'Достигло! Можна збирати.', glade_first_crop: 'Перший урожай! Хтось уже почув, як смачно пахне.', glade_guest_rabbit: 'Прийшов кролик. Він дуже любить моркву!', glade_guest_mouse: 'Прибігла мишка. Їй до смаку гарбуз!', glade_guest_tit: 'Прилетіла синичка. Вона любить насіння соняшника!', glade_guest_snail: 'Приповз равлик. Він ласує полуницею!', glade_fed: 'Смачно! Дякує тобі.', glade_tomorrow: 'Загляни завтра — все підросте!', glade_pet: 'Твій улюбленець тепер живе на галявині.', glade_order_offer: 'Є замовлення! Порахуєш, скільки треба?' };

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.
const ru: Record<keyof typeof uk, string> = { subtitle: 'Моя поляна', glade_title: 'Моя поляна', glade_home: 'Домой', glade_build: 'Строить', glade_pick: 'Собрать', glade_feed: 'Покормить', glade_plant: 'Посадить', glade_hello_1: 'Это твоя поляна! Здесь можно строить и выращивать всё, что захочешь.', glade_hello_2: 'Подойди к участку и нажми «Строить».', glade_first_piece: 'Первая деталь стоит! Строим дальше.', glade_door: 'Есть дверь! Теперь можно зайти внутрь.', glade_roof: 'Над домиком сама выросла крыша. Как уютно!', glade_first_bed: 'Грядка готова! Посадим семечко.', glade_sprout: 'Смотри, взошло! Завтра подрастёт ещё.', glade_ripe: 'Созрело! Можно собирать.', glade_first_crop: 'Первый урожай! Кто-то уже почуял, как вкусно пахнет.', glade_guest_rabbit: 'Пришёл кролик. Он очень любит морковку!', glade_guest_mouse: 'Прибежала мышка. Ей по вкусу тыква!', glade_guest_tit: 'Прилетела синичка. Она любит семечки подсолнуха!', glade_guest_snail: 'Приползла улитка. Она лакомится клубникой!', glade_fed: 'Вкусно! Спасибо тебе.', glade_tomorrow: 'Загляни завтра — всё подрастёт!', glade_pet: 'Твой любимец теперь живёт на поляне.', glade_order_offer: 'Есть заказ! Посчитаешь, сколько нужно?' };

export const strings = { id: 'glade', table: { uk, ru }, spoken: { glade_hello_1: 'joy', glade_hello_2: 'warm', glade_first_piece: 'joy', glade_door: 'joy', glade_roof: 'warm', glade_first_bed: 'warm', glade_sprout: 'joy', glade_ripe: 'joy', glade_first_crop: 'joy', glade_guest_rabbit: 'joy', glade_guest_mouse: 'joy', glade_guest_tit: 'joy', glade_guest_snail: 'joy', glade_fed: 'warm', glade_tomorrow: 'calm', glade_pet: 'warm', glade_order_offer: 'warm' } } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { glade: typeof strings }
}
