import { uTime } from '../core/materials';
import type { WorldState } from '../core/save';
import { firstDay } from '../ui/welcome';
import type { Game } from './context';
import { tour } from './flyover';
import { playStory, storyOf } from './story';

/**
 * The world's opening scene after the prologue (WorldDef.introAt; the customer's word of 2026-12-14 on «Вариант Б»:
 * «Да, без кадра 4», and «Нет, хватит искорок» - no line of the cat in between). The prologue shown at "Play", the
 * scene does not follow it at once: she is in the world, the cat's sparkles lead her to its place (the first world: the
 * broken Crystal), and the scene starts at the first of three - she has come within INTRO_NEAR_M of the place, she has
 * been in the world INTRO_WAIT_S of game time, she has come within INTRO_CHARACTER_M of a character in the world (the
 * characters do not talk before it). Then, as an entry goes on (./start.ts): the tour, the first day, the cat's
 * "run after the sparkles". The wait is the save's (`ws.intro`): a reload starts her at the spawn (./context.ts
 * worldPart) and counts the time anew.
 */
export const INTRO_NEAR_M = 4;
export const INTRO_WAIT_S = 45;
export const INTRO_CHARACTER_M = 3;
export const INTRO_ID = 'story_intro';

export type IntroWhy = 'place' | 'time' | 'character';

/** The scene waits for her (the prologue shown, the scene not yet). */
export const introWaits = (ws: Pick<WorldState, 'intro' | 'flags'>): boolean => ws.intro === 'waits' && ws.flags[INTRO_ID] !== true;

/** Which of the three starts the scene now, in their order; null - none yet. */
export function introDue(o: { place: number; seconds: number; character: number }): IntroWhy | null {
  if (o.place <= INTRO_NEAR_M) return 'place';
  if (o.character <= INTRO_CHARACTER_M) return 'character';
  if (o.seconds >= INTRO_WAIT_S) return 'time';
  return null;
}

/** The lines left out when the book shows the scene `id` again: those it was played without. */
export function introWithout(g: Pick<Game, 'ws' | 'world'>, id: string): readonly string[] | undefined {
  return id === INTRO_ID && g.ws.intro === 'short' ? g.world.introAt?.without : undefined;
}

/**
 * At an entry with the prologue just shown: the world has a place for its scene and the scene, not seen yet - it is
 * put off (the save says so). True when it was.
 */
export function deferIntro(g: Game): boolean {
  if (!g.world.introAt || g.ws.flags[INTRO_ID] || !storyOf(g)?.stories.some((s) => s.id === INTRO_ID)) return false;
  g.ws.intro = 'waits'; g.persist();
  return true;
}

/** What the wait reads each frame: where she is from the place and from the nearest character, the game's clock. */
export interface IntroWatch { place(): number; character(): number; now(): number; free(): boolean }

export function introWatch(g: Game): IntroWatch {
  const at = g.world.introAt!;
  return {
    place: () => Math.hypot(g.hero.root.position.x - at.x, g.hero.root.position.z - at.z),
    character: () => Math.min(Infinity, ...(g.world.npcs?.() ?? []).filter((n) => n.here !== false)
      .map((n) => Math.hypot(g.hero.root.position.x - n.pos.x, g.hero.root.position.z - n.pos.z))),
    now: () => uTime.value,
    // a scene, the tour, a card or a task holds the game: the scene waits for it to end
    free: () => !g.busy && !storyOf(g)?.active,
  };
}

/** The wait now (the walkthrough reads it and may move its clock: `?debug`, src/game/debug.ts). */
export const introState: { waiting: boolean; seconds: number; why: IntroWhy | null } = { waiting: false, seconds: 0, why: null };

/** The scene played at its place, then the rest of the entry (./start.ts enterWorld). */
export async function playIntroNow(g: Game, why: IntroWhy, again: () => void = () => { requestAnimationFrame(() => { watchIntro(g); }); }): Promise<void> {
  introState.waiting = false; introState.why = why;
  g.ws.intro = 'short'; g.persist();
  // refused (another scene took the controls in the same frame): it waits again
  if (!(await playStory(g, INTRO_ID, { without: g.world.introAt?.without }))) { g.ws.intro = 'waits'; g.persist(); again(); return; }
  await tour(g, { silent: true });   // right after the scene at the Crystal: no word of the cat over the flight, the way follows
  firstDay(g);   // PLAY-21: the first day is marked, no star
  if (g.world.characters?.length) void g.speech.line('go_next', 'hint', 6000);
}

/**
 * Waits for the scene's moment, frame by frame, while the world is the one it began in (a world left ends the wait;
 * the save keeps it). The game's own clock (the time of a hidden page or a held frame does not count).
 */
export function watchIntro(g: Game, watch: IntroWatch = introWatch(g),
  next: (fn: () => void) => void = (fn) => { requestAnimationFrame(fn); }): void {
  const ws = g.ws;
  let last = watch.now();
  introState.waiting = true; introState.seconds = 0; introState.why = null;
  const go = () => {
    if (g.ws !== ws || !introWaits(ws)) { introState.waiting = false; return; }
    const now = watch.now();
    introState.seconds += Math.max(0, now - last); last = now;
    const why = watch.free() ? introDue({ place: watch.place(), seconds: introState.seconds, character: watch.character() }) : null;
    // refused, it waits again from the next frame
    if (why) { void playIntroNow(g, why, () => { next(() => { watchIntro(g, watch, next); }); }); return; }
    next(go);
  };
  go();
}
