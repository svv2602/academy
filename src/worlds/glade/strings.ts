/**
 * The texts of «Моя галявина» (WORLD-29, ./index.ts). No spoken line of its own yet: the cat's lines of the place come
 * with its voice (VOICE-19, the limit of 55 requests), recorded once in the end.
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `glade_`: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { WorldStrings } from '../../ui/strings';

const uk = { subtitle: 'Моя галявина', glade_title: 'Моя галявина', glade_home: 'Додому', glade_to_reserve: 'Заповідник', glade_reserve_open: 'Дивись, третя хвіртка відчинилася! За нею — заповідник.', glade_build: 'Будувати', glade_pick: 'Зібрати', glade_feed: 'Нагодувати', glade_plant: 'Посадити', glade_fill: 'Насипати', glade_cook: 'Приготувати', glade_treat: 'Пригостити', glade_hello_1: 'Це твоя галявина! Тут можна будувати й вирощувати все, що забажаєш.', glade_hello_2: 'Підійди до ділянки й натисни «Будувати».', glade_first_piece: 'Перша деталь стоїть! Будуймо далі.', glade_door: 'Є двері! Тепер можна зайти досередини.', glade_roof: 'Над будиночком сам виріс дах. Як затишно!', glade_first_bed: 'Грядка готова! Посадимо насінинку.', glade_sprout: 'Дивись, зійшло! Завтра підросте ще.', glade_ripe: 'Достигло! Можна збирати.', glade_first_crop: 'Перший урожай! Хтось уже почув, як смачно пахне.', glade_guest_rabbit: 'Прийшов кролик. Він дуже любить моркву!', glade_guest_mouse: 'Прибігла мишка. Їй до смаку гарбуз!', glade_guest_tit: 'Прилетіла синичка. Вона любить насіння соняшника!', glade_guest_snail: 'Приповз равлик. Він ласує полуницею!', glade_fed: 'Смачно! Дякує тобі.', glade_tomorrow: 'Загляни завтра — все підросте!', glade_pet: 'Твій улюбленець тепер живе на галявині.', glade_order_offer: 'Є замовлення! Порахуєш, скільки треба?', glade_world_piece: 'Ого, це ж дарунок з іншого світу! Тепер на галявині трохи його чар.', glade_pet_fed: 'Смакота з рідного світу! Дивись, яка радість!', glade_garden_offer: 'Подивись на свою ділянку — тут є задачка!', glade_garden_planted: 'Готово! Тепер на грядках усе росте.', glade_garden_seeds: 'Тримай насінинки — сади, де захочеш!', glade_garden_treat: 'Ням-ням! Усі пригостилися!', glade_bed_moved: 'Твоя грядка й кролик уже тут, на галявині!', glade_house_found: 'Дивись — у домику хтось оселився!', glade_closet: 'Переодягтися', glade_closet_hello: 'Ось твоя шафа! Тут сукні й черевички.', glade_closet_dress: 'У шафі нова сукня!', glade_closet_shoes: 'Нові черевички вже в шафі!' };

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.

export const strings = { id: 'glade', table: { uk }, spoken: { glade_reserve_open: 'joy', glade_hello_1: 'joy', glade_hello_2: 'warm', glade_first_piece: 'joy', glade_door: 'joy', glade_roof: 'warm', glade_first_bed: 'warm', glade_sprout: 'joy', glade_ripe: 'joy', glade_first_crop: 'joy', glade_guest_rabbit: 'joy', glade_guest_mouse: 'joy', glade_guest_tit: 'joy', glade_guest_snail: 'joy', glade_fed: 'warm', glade_tomorrow: 'calm', glade_pet: 'warm', glade_order_offer: 'warm', glade_world_piece: 'joy', glade_pet_fed: 'joy', glade_garden_offer: 'warm', glade_garden_planted: 'joy', glade_garden_seeds: 'joy', glade_garden_treat: 'joy', glade_bed_moved: 'joy', glade_house_found: 'joy', glade_closet_hello: 'joy', glade_closet_dress: 'joy', glade_closet_shoes: 'joy' } } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { glade: typeof strings }
}
