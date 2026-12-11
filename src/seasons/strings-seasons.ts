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
  // --- the winter of the hub (step 2): the cat's word of the first star and of the carollers (src/worlds/hub/carols.ts)
  hub_first_star: 'Глянь на небо — засяяла перша зірка! На Святвечір вечеряти сідають, коли вона засяє.',
  hub_carols: 'Чуєш? Колядники йдуть із зіркою! Вони співають пісні-побажання.',
};

const spoken = {
  fox_snow_ask: 'joy', fox_snow_thanks: 'joy', fairy_winter: 'joy', hub_first_star: 'warm', hub_carols: 'joy',
} as const satisfies Record<keyof typeof uk, VoiceStyle>;

/** The lines the residents say, each in its own voice. */
const cast = {
  fox_snow_ask: { world: 'fairy', who: 'fox' }, fox_snow_thanks: { world: 'fairy', who: 'fox' },
} as const satisfies Partial<Record<keyof typeof uk, { world: string; who: string }>>;

/** A key of the pack's texts. */
export type SeasonsKey = keyof typeof uk;

export const strings = { id: 'seasons', table: { uk }, spoken, cast } satisfies PackStrings;
