/**
 * The texts of the seasons of the worlds (WORLD-31, docs/worlds/seasons.md): the requests of a season and the cat's words
 * of a season come. They come with the pack of the seasons (./index.ts, brought apart from the installation as the pack
 * of the logic tasks is: the voice of the core is full) and join the shared table when it does (src/game/season-pack.ts).
 * Until the pack is here nothing of them is said: the worlds show their season all the same, the requests wait.
 *
 * A line a character says is in `cast`: it is recorded in that character's voice alone (src/ui/strings.ts
 * `recordingList`). Only `import type` here, like a world's strings.ts (tools/sync_phrases.mjs loads this file in Node).
 * Texts accepted by the customer on 2026-12-11 («ок, принимается»).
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
  // --- the winter of the hub (step 2): the cat's word of the first star and of the carollers (src/worlds/hub/carols.ts)
  hub_first_star: 'Глянь на небо — засяяла перша зірка! На Святвечір вечеряти сідають, коли вона засяє.',
  hub_carols: 'Чуєш? Колядники йдуть із зіркою! Вони співають пісні-побажання.',
  // --- the winter of the Sweet Land (step 4): Pastila's sugar snowflake - her ask is the task's own question too -, the
  // cat's word of the powder and its hints of the second half
  pastila_snow_ask: 'Ой, цукрова сніжинка розламалася навпіл! Знайди половинку, щоб вона стала цілою.',
  pastila_snow_thanks: 'Ціла сніжинка! Дякую, сонечко!',
  sweet_winter: 'Дивись, Солодку країну присипало цукровою пудрою!',
  sweet_snow_hint_1: 'Друга половинка має бути, як у дзеркалі.',
  sweet_snow_hint_2: 'Дивись, я покажу, як візерунок відбивається.',
};

const spoken = {
  fox_snow_ask: 'joy', fox_snow_thanks: 'joy', fairy_winter: 'joy', sea_winter_word: 'joy', sea_winter_ask: 'joy', sea_winter_thanks: 'joy', hub_first_star: 'warm', hub_carols: 'joy',
  pastila_snow_ask: 'joy', pastila_snow_thanks: 'joy', sweet_winter: 'joy', sweet_snow_hint_1: 'warm', sweet_snow_hint_2: 'warm',
} as const satisfies Record<keyof typeof uk, VoiceStyle>;

/** The lines the residents say, each in its own voice. */
const cast = {
  fox_snow_ask: { world: 'fairy', who: 'fox' }, fox_snow_thanks: { world: 'fairy', who: 'fox' },
  pastila_snow_ask: { world: 'sweet', who: 'pastila' }, pastila_snow_thanks: { world: 'sweet', who: 'pastila' },
  sea_winter_ask: { world: 'sea', who: 'iskorka' }, sea_winter_thanks: { world: 'sea', who: 'iskorka' },
} as const satisfies Partial<Record<keyof typeof uk, { world: string; who: string }>>;

/** A key of the pack's texts. */
export type SeasonsKey = keyof typeof uk;

export const strings = { id: 'seasons', table: { uk }, spoken, cast } satisfies PackStrings;
