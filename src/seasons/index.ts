/**
 * The pack of the seasons (WORLD-31): the texts and the voice of the requests of the seasons and of the cat's words of a
 * season, brought apart from the installation (src/game/pack-load.ts) - the voice of the core is full. The game hands it
 * to `joinSeasons` (src/game/season-pack.ts); nothing of the installation imports this module but by `import()`.
 */
import type { SeasonsPack } from '../game/season-pack';
import { strings } from './strings-seasons';
import CLIPS from './clips.json';

export const pack: SeasonsPack = { strings, clips: CLIPS };
