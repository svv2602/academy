/**
 * The pack of the prologue «Ліра» (the customer's word of 2026-12-12): its scene, the texts and the voice of its lines,
 * brought apart from the installation (src/game/pack-load.ts) - the core has no room for its pictures. The game hands
 * it to `joinPrologue` (src/game/prologue.ts); nothing of the installation imports this module but by `import()`.
 */
import type { ProloguePack } from '../game/prologue';
import { strings } from './strings-prologue';
import { PROLOGUE } from './story';
import CLIPS from './clips.json';

export const pack: ProloguePack = { strings, clips: CLIPS, story: PROLOGUE };
