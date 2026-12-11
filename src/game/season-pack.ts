/**
 * The pack of the seasons as the installation knows it (WORLD-31, src/seasons/): its texts and the names of its recorded
 * clips, handed in once it is brought (./pack-load.ts). Until then `seasonsHere` says no: the worlds show their season,
 * but no request of a season is asked and the cat says no word of it (src/game/dialogue.ts, src/worlds/fairy/index.ts) -
 * a line without its text and its clip is never said.
 */
import { packClips } from '../core/voice';
import { addStrings } from '../ui/strings';
import type { PackStrings } from './pack';

/** The pack: its texts (`cast`: the lines of the residents, each in its own voice) and its recorded clips (src/seasons/clips.json). */
export interface SeasonsPack { strings: PackStrings; clips: readonly string[] }

/** The pack's name in the build: its folders code/seasons/ and voice/seasons/, its entry in packs.json (tools/world-files.mjs PACKS). */
export const SEASONS_PACK = 'seasons';

let here = false;
/** The pack is here: its lines can be said. */
export const seasonsHere = () => here;

/** The pack hands itself in: its texts join the shared table, its clips the voice. A second call changes nothing. */
export function joinSeasons(pack: SeasonsPack): void {
  if (here) return;
  addStrings(pack.strings, false);
  packClips(pack.strings.id, pack.clips);
  here = true;
}
