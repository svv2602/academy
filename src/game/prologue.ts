/**
 * The prologue «Ліра» (the customer's word of 2026-12-12: «да, пролог картинками, кадры ок, пределы ставим»): ten
 * frames of the way from home into the Fairy Kingdom, before the game. The heroine is Ліра of the prologue since the old
 * heroine left the game (the customer's word of 2026-12-12 «готовим переход; от старой игры ничего не сохраняем»).
 *
 * Its pictures, texts and voice are a pack brought apart from the installation (src/prologue/, ./pack-load.ts): the
 * core has no room for them. It is shown once - to a new save and to a save already played alike - at "Play", before
 * the entry into the world (./start.ts); it is marked seen in the first world's part of the save
 * (`worlds.fairy.flags.story_prologue`, the format of the save does not change), and the book shows it again. When
 * the pack is not here at "Play" (no network at the first launch, a slow one) the game goes on as it is: the prologue
 * waits for the next launch with the pack in place. Nothing waits for it longer than PACK_WAIT_MS. The pack is asked
 * for as soon as the start screen shows (`bringPrologueEarly`), so that it is here by "Play".
 */
import * as THREE from 'three';
import { packClips } from '../core/voice';
import { addStrings } from '../ui/strings';
import type { Game } from './context';
import type { PackStrings } from './pack';
import { createWorldScope } from './scope';
import { createStoryPlayer, type StoryDef, type StoryPlayer } from './story';

/** The pack: its texts (`cast`: the storyteller's lines), its recorded clips (src/prologue/clips.json) and its scene. */
export interface ProloguePack { strings: PackStrings; clips: readonly string[]; story: StoryDef }

/** The pack's name in the build: its folders code/prologue/, voice/prologue/ and story/prologue/ (tools/world-files.mjs PACKS). */
export const PROLOGUE_PACK = 'prologue';
/** The id of its scene: the name of its flag in the first world's part of the save. */
export const PROLOGUE_ID = 'story_prologue';
/** The world whose part of the save keeps the flag. */
export const PROLOGUE_WORLD = 'fairy';
/** ms "Play" waits for a pack still being brought; then the game goes on without the prologue. */
export const PACK_WAIT_MS = 4000;

let story: StoryDef | null = null;
/** The pack is here: the prologue can be shown. */
export const prologueHere = () => story !== null;

/** The pack hands itself in: its texts join the shared table, its clips the voice. A second call changes nothing. */
export function joinPrologue(pack: ProloguePack): void {
  if (story) return;
  addStrings(pack.strings, false);
  packClips(pack.strings.id, pack.clips);
  story = pack.story;
}

type SaveFlags = Pick<Game['save'], 'worlds'>;
/** Whether the prologue was shown in this save. */
export const prologueSeen = (save: SaveFlags): boolean => save.worlds?.[PROLOGUE_WORLD]?.flags?.[PROLOGUE_ID] === true;
function markSeen(save: SaveFlags): void {
  const worlds = save.worlds ??= {} as NonNullable<SaveFlags['worlds']>;
  const ws = worlds[PROLOGUE_WORLD] ??= { flags: {} } as NonNullable<SaveFlags['worlds']>[string];
  ws.flags = { ...ws.flags, [PROLOGUE_ID]: true };
}

let player: StoryPlayer | null = null, shown: StoryPlayer['log'] = [], ended: string | null = null;
/**
 * For the walkthrough (?debug, `__game.prologue`): the player on screen (null when none), the frames shown by the last
 * one and how it ended, whether the pack is here and the save has seen it, and the book's entry.
 */
export function prologueDebug(g: Game) {
  return {
    player: () => player, log: () => shown, ended: () => ended, here: prologueHere, seen: () => prologueSeen(g.save),
    book: () => prologueInBook(g),
  };
}

/** Plays the scene once more (the book): its own player over the overlay of the scenes, gone once it ends. */
async function show(g: Game): Promise<'end' | 'skip' | 'busy' | 'none'> {
  if (!story || player) return 'busy';
  const scope = createWorldScope(new THREE.Scene());
  const p = player = createStoryPlayer(g, [story], scope);
  try { const how = await p.play(story.id); ended = how; return how; } finally { shown = [...p.log]; player = null; scope.dispose(); }
}

/**
 * At "Play" (./start.ts): the prologue, if the save has not seen it and the pack is here
 * (or comes within PACK_WAIT_MS). Marked seen as it starts, as a world's scene is. True when it was shown.
 */
export async function prologueAtPlay(g: Game, bring: () => Promise<unknown>): Promise<boolean> {
  if (prologueSeen(g.save)) return false;
  if (!story) await Promise.race([bring().catch(() => {}), new Promise((r) => { setTimeout(r, PACK_WAIT_MS); })]);
  if (!story || g.busy) return false;
  markSeen(g.save); g.persist();
  const how = await show(g);
  return how === 'end' || how === 'skip';
}

/**
 * As soon as the start screen shows (src/main.ts): a save that has not seen the prologue has its pack brought at once,
 * so that "Play" finds it here - PACK_WAIT_MS alone gave a slow phone too little time, and the first launch decides
 * whether a child goes on (the lead's word of 2026-12-13: «Первый запуск у ребёнка решает, пролог должен прийти
 * сразу»). A save that has seen it asks for nothing, nor does the data saver (`mayDownload`). True when it was asked.
 */
export function bringPrologueEarly(save: SaveFlags, bring: () => Promise<unknown>, mayDownload: () => boolean): boolean {
  if (prologueSeen(save) || !mayDownload()) return false;
  void bring().catch(() => {});
  return true;
}

/** The book's entry of the prologue: only once she has seen it and the pack is here. */
export function prologueInBook(g: Game): { id: string; icon: string; title: StoryDef['title']; play: () => void } | null {
  if (!story || !prologueSeen(g.save)) return null;
  return { id: story.id, icon: story.icon, title: story.title, play: () => { void show(g); } };
}
