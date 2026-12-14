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

/**
 * A new game that starts at home (the plan «День начинается дома», step 2; the customer's words of 2026-12-14 on the
 * frames: 3-4 «Мостик (Recommended)», 5-7 «Картинками (Recommended)», 10 «Убрать (Recommended)») sees no prologue at
 * "Play": the game itself is frames 1-2 (the room, the porch), and the rest comes on her way in parts - the bridge as
 * she goes through the wicket of her glade, the Tree as she first comes to it, the arch as she steps into the pink one.
 * The frames of each part, counted from 0. The tenth is no one's: mum says it at the porch.
 */
export const PROLOGUE_PARTS = { bridge: [2, 3], tree: [4, 5, 6], arch: [7, 8] } as const;
export type ProloguePart = keyof typeof PROLOGUE_PARTS;
/** The flag of a save whose new game started at home: it sees the parts, and the book the frames of the parts. */
export const PROLOGUE_HOME = 'prologue_home';
/** The flag of a part: shown once, as the whole is. */
export const partFlag = (part: ProloguePart) => `${PROLOGUE_ID}_${part}`;
const flag = (save: SaveFlags, key: string) => save.worlds?.[PROLOGUE_WORLD]?.flags?.[key] === true;
function mark(save: SaveFlags, key: string): void {
  const worlds = save.worlds ??= {} as NonNullable<SaveFlags['worlds']>;
  const ws = worlds[PROLOGUE_WORLD] ??= { flags: {} } as NonNullable<SaveFlags['worlds']>[string];
  ws.flags = { ...ws.flags, [key]: true };
}
/** The save started at home: its prologue comes in parts. */
export const prologueAtHome = (save: SaveFlags): boolean => flag(save, PROLOGUE_HOME);

/**
 * A scene of the given frames of the whole: its own id, and its last frame pulls out (a scene ends so, src/game/story.ts
 * storyProblems) - the whole's frame 4 and 7 move in, the next one of the whole took them on.
 */
export function framesOf(full: StoryDef, id: string, frames: readonly number[]): StoryDef {
  const shots = frames.map((i) => full.shots[i]).filter((s) => s !== undefined);
  return { ...full, id, shots: shots.map((s, i) => (i === shots.length - 1 && s.zoom !== 'out' ? { ...s, zoom: 'out' } : s)) };
}
export const partStory = (full: StoryDef, part: ProloguePart): StoryDef => framesOf(full, partFlag(part), PROLOGUE_PARTS[part]);
/** The book's scene of a save that started at home: the frames of its parts, in their order. */
const HOME_FRAMES = [...PROLOGUE_PARTS.bridge, ...PROLOGUE_PARTS.tree, ...PROLOGUE_PARTS.arch];

/**
 * A new game starts at home: the save is marked so - the whole is never shown at "Play" (it is marked seen), the parts
 * come on her way. Only a save that has not seen the prologue; true when it was marked.
 */
export function startPrologueAtHome(g: Pick<Game, 'save' | 'persist'>): boolean {
  if (prologueSeen(g.save)) return false;
  mark(g.save, PROLOGUE_ID); mark(g.save, PROLOGUE_HOME); g.persist();
  return true;
}

/** Her glade's wicket to the hub reads «До Дерева» until the bridge is seen: the first way of a game started at home. */
export const wicketToTree = (save: SaveFlags): boolean => prologueAtHome(save) && !flag(save, partFlag('bridge'));

/** The loader of the pack, as main.ts handed it in at the start screen: a part asks for it, as "Play" does. */
let bringer: (() => Promise<unknown>) | null = null;

/**
 * A part of the prologue on her way (a save that started at home, the part not yet seen, the pack here or come within
 * PACK_WAIT_MS, the game free): marked seen as it starts. Resolves when it is over - true when it was shown.
 */
export async function playProloguePart(g: Game, part: ProloguePart): Promise<boolean> {
  if (!prologueAtHome(g.save) || flag(g.save, partFlag(part))) return false;
  if (!story && bringer) await Promise.race([bringer().catch(() => {}), new Promise((r) => { setTimeout(r, PACK_WAIT_MS); })]);
  if (!story || g.busy) return false;
  mark(g.save, partFlag(part)); g.persist();
  const how = await show(g, partStory(story, part));
  return how === 'end' || how === 'skip';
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
    home: () => prologueAtHome(g.save), parts: () => Object.fromEntries(Object.keys(PROLOGUE_PARTS).map((p) => [p, flag(g.save, partFlag(p as ProloguePart))])),
  };
}

/** Plays the scene once more (the book): its own player over the overlay of the scenes, gone once it ends. */
async function show(g: Game, scene: StoryDef | null = story): Promise<'end' | 'skip' | 'busy' | 'none'> {
  if (!scene || player) return 'busy';
  const scope = createWorldScope(new THREE.Scene());
  const p = player = createStoryPlayer(g, [scene], scope);
  try { const how = await p.play(scene.id); ended = how; return how; } finally { shown = [...p.log]; player = null; scope.dispose(); }
}

/**
 * At "Play" (./start.ts): the prologue, if the save has not seen it and the pack is here
 * (or comes within PACK_WAIT_MS). Marked seen as it starts, as a world's scene is. True when it was shown.
 */
export async function prologueAtPlay(g: Game, bring: () => Promise<unknown>): Promise<boolean> {
  if (prologueSeen(g.save)) return false;
  if (!story) await Promise.race([bring().catch(() => {}), new Promise((r) => { setTimeout(r, PACK_WAIT_MS); })]);
  if (!story || g.busy) return false;
  mark(g.save, PROLOGUE_ID); g.persist();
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
  bringer = bring;
  const waiting = !prologueSeen(save) || (prologueAtHome(save) && Object.keys(PROLOGUE_PARTS).some((p) => !flag(save, partFlag(p as ProloguePart))));
  if (!waiting || !mayDownload()) return false;
  void bring().catch(() => {});
  return true;
}

/** The book's entry of the prologue: only once she has seen it and the pack is here. */
export function prologueInBook(g: Game): { id: string; icon: string; title: StoryDef['title']; play: () => void } | null {
  if (!story || !prologueSeen(g.save)) return null;
  const scene = prologueAtHome(g.save) ? framesOf(story, story.id, HOME_FRAMES) : story;
  return { id: story.id, icon: story.icon, title: story.title, play: () => { void show(g, scene); } };
}
