/**
 * The texts of «Моя галявина» (WORLD-29, ./index.ts). No spoken line of its own yet: the cat's lines of the place come
 * with its voice (VOICE-19, the limit of 55 requests), recorded once in the end.
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `glade_`: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { WorldStrings } from '../../ui/strings';

const uk = { subtitle: 'Моя галявина', glade_title: 'Моя галявина', glade_home: 'Додому', glade_build: 'Будувати', glade_pick: 'Зібрати', glade_feed: 'Нагодувати', glade_plant: 'Посадити' };

// Exactly the keys of uk: a missing translation or a key of one language only fails `tsc` right here.
const ru: Record<keyof typeof uk, string> = { subtitle: 'Моя поляна', glade_title: 'Моя поляна', glade_home: 'Домой', glade_build: 'Строить', glade_pick: 'Собрать', glade_feed: 'Покормить', glade_plant: 'Посадить' };

export const strings = { id: 'glade', table: { uk, ru }, spoken: {} } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { glade: typeof strings }
}
