/**
 * The texts of «Заповідник», the grey build (./index.ts, WORLD-12). The grey build speaks nothing of its own: its
 * conversations say the shared recorded lines under the shared clips, as the grey builds of the Sweet Land and the Sky
 * Islands did; the world's own lines (docs/worlds/world-6-lines.md, accepted by the customer 2026-12-11: «тексты
 * принимаю») come with their recording, `spoken` and the clips together. Here: what is never said - the world's
 * subtitle, the button of the wicket home, the card of a feather, the buttons of the six deeds, the book's titles of
 * the cut-scenes, and the residents' short and full names (the customer's decision 2026-12-11, question 4).
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `reserve_`: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { WorldStrings } from '../../ui/strings';

const uk = {
  subtitle: 'Заповідник', reserve_home: 'Додому', reserve_part: 'Перо Лелеки!', reserve_count: '{n} з 5',
  // the buttons of the six deeds in the world (docs/worlds/world-6.md, WORLD-32 - WORLD-36 and the tracks)
  reserve_tracks: 'Сліди', reserve_scales: 'Терези', reserve_clock: 'Годинник', reserve_rink: 'Ковзанка',
  reserve_rink_ask: 'Клади стрілки, а я поїду! Тільки врахуй: я зупиняюся аж біля замету.',
  reserve_rink_way: 'Ковзанчик чекає біля ковзанки.',
  reserve_tracks_way: 'Іди по слідах до знахідок: {n} з {of}.',
  reserve_sapling_way: 'Посади жолудь у степу, там, де світиться.',
  reserve_tracks_whose: 'Чий це слід? Знайди картку з таким самим слідом.',
  reserve_cam: 'Фотопастка', reserve_tree: 'Дубок', reserve_dune: 'Бархан',
  // the secrets (PLAY-07, ./secrets.ts): the cat's words on a find, subtitles until the world's voice brings them spoken
  reserve_secret_chest: 'Ого, у норі за пагорбом скриня! А в ній зірочки!',
  reserve_secret_aurora: 'Постій тихенько… Сяйво яскравішає, а з лунок виглядають тюленята!',
  reserve_secret_nest: 'Дивись, на знімку гніздо лелеки, а в ньому пташенята!',
  reserve_secret_mirage: 'Міраж! Бачиш, у повітрі хатинка доглядача? Її насправді тут немає.',
  // the babies saved (PLAY-69, ./rescued.ts): the cat's words, subtitles until the world's voice brings them spoken
  reserve_saved_forest: 'Зайченя одужало! Воно поїде жити на твою галявину.',
  reserve_saved_steppe: 'Бабаченя поїде з нами на галявину. Там для нього є місце.',
  reserve_saved_shore: 'Чайченя вже літає! Візьмемо його додому, у вольєр.',
  reserve_saved_desert: 'Фенек вушками махає — він згоден переїхати до нас!',
  reserve_saved_polar: 'Тюленятко їде на галявину! Там зробимо йому ставочок.',
  // the trail camera (WORLD-34, ./camera.ts): the lands on its card, its window's two lines, the wait for its day
  reserve_land_forest: 'Ліс', reserve_land_steppe: 'Степ', reserve_land_shore: 'Берег', reserve_land_desert: 'Пустеля',
  reserve_land_polar: 'Крижаний край',
  reserve_cam_sort: 'Розклади знімки: кожного звіра — у свій рядок.', reserve_cam_most: 'Кого було найбільше?',
  reserve_cam_wait: 'Фотопастка знімає: {land}. Знімки будуть завтра.',
  // Leleka's question at the scales (WORLD-32), a subtitle under a recorded line until her own line is recorded
  reserve_scales_ask: 'Постав гирі на шальку, щоб терези вирівнялися.',
  // Povilna's feeding clock (WORLD-33, ./feeding.ts): the bubble on the way to it, the feedings set so far
  reserve_feed_way: 'Годинник годування біля оазису: {n} з 3.',
  // the finale (./index.ts): the cat's word as the fan opens, a subtitle until the world's voice
  reserve_fan_whole: 'Пера склалися у віяло! Заповідник знову живий!',
  // the book's buttons of the cut-scenes
  reserve_story_title_intro: 'Початок історії Заповідника', reserve_story_title_fan: 'Віяло з пер Лелеки',
  // the residents' short names, and the full ones under a resident's card
  reserve_name_burmylo: 'Бурмило', reserve_name_leleka: 'Лелека', reserve_name_shustriachka: 'Шустрячка',
  reserve_name_povilna: 'Повільна', reserve_name_kovzanchyk: 'Ковзанчик',
  reserve_fullname_burmylo: 'Доглядач Бурмило', reserve_fullname_leleka: 'Тітка Лелека',
  reserve_fullname_shustriachka: 'Ховрашка Шустрячка', reserve_fullname_povilna: 'Бабця Повільна',
  reserve_fullname_kovzanchyk: 'Пінгвінчик Ковзанчик',
};

export const strings = { id: 'reserve', table: { uk }, spoken: {} } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { reserve: typeof strings }
}
