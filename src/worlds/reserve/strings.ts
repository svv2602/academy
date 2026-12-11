/**
 * The texts of «Заповідник», the grey build (./index.ts, WORLD-12). The grey build speaks nothing of its own: its
 * conversations say the shared recorded lines under the shared clips, as the grey builds of the Sweet Land and the Sky
 * Islands did; the world's own lines (docs/worlds/world-6-lines.md, the draft of 2026-12-11 on the customer's
 * acceptance) come with the recording. Here: the world's subtitle, the button of the wicket home, the card of a feather,
 * the two places where a feather lies in the world, the stand-ins of the rink and the clock, and the residents' names
 * (the customer's decision 2026-12-11, question 4).
 *
 * Only `import type` and `declare module` here: tools/sync_phrases.mjs loads this file in Node. Its keys start with
 * `reserve_`: a key the shared strings already have is an error (`addStrings`, src/ui/strings.ts).
 */
import type { WorldStrings } from '../../ui/strings';

const uk = {
  subtitle: 'Заповідник', reserve_home: 'Додому', reserve_part: 'Перо Лелеки!', reserve_count: '{n} з 5',
  reserve_clock: 'Годинник', reserve_rink: 'Ковзанка',
  // the residents' names (not spoken: the grey build's figures carry no line of their own yet)
  reserve_name_burmylo: 'Бурмило', reserve_name_leleka: 'Лелека', reserve_name_shustriachka: 'Шустрячка',
  reserve_name_povilna: 'Повільна', reserve_name_kovzanchyk: 'Ковзанчик',
};

export const strings = { id: 'reserve', table: { uk }, spoken: {} } satisfies WorldStrings;

declare module '../../ui/strings' {
  interface WorldTables { reserve: typeof strings }
}
