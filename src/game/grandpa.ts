/**
 * Pip's grandpa, the captain (Season 2, step 3: WORLD-28, PLAY-43, PLAY-44; docs/18-season-2-step3.md). The customer's
 * answers of 2026-12-02: he comes with the first piece of Pip's map in the worlds 3-5 and stays beside Pip there,
 * telling what he saw and asking her (1а); the map whole, he takes Pip home from the Great Tree; then, every third day
 * of play, the two come to visit (2а); he is "дідусь Піпа" / "Grandpa" (3а).
 *
 * Here: when he is met and shown, his stories (three a world, a new one a day, round and round), when Pip is ready to
 * fly home and when the farewell is due, and the days of the visits - read of the save and the day, nothing of the
 * scene. The scenes, his figure and the worlds' places come with the parts that play them.
 */
import type { WordId } from '../s2/types';
import type { Save } from '../core/save';
import { MAP_PLACES } from '../ui/wordbook';
import { dayKey } from './playtime';

type PipSave = Pick<Save, 'english' | 'pip'>;

/** The worlds he stands in beside Pip, until Pip flies home: the sea, the Sweet Land, the sky. */
export const GRANDPA_WORLDS = ['sea', 'sweet', 'sky'] as const;
export type GrandpaWorld = (typeof GRANDPA_WORLDS)[number];
export const isGrandpaWorld = (w: string): w is GrandpaWorld => (GRANDPA_WORLDS as readonly string[]).includes(w);

/** The pieces of Pip's map those worlds keep (their numbers in `save.pip.pieces`, as the book reads them). */
export const GRANDPA_PIECES: readonly number[] = GRANDPA_WORLDS.map((w) => (MAP_PLACES as readonly string[]).indexOf(w) + 1);

/** Pip has flown home (PLAY-43): the day of the farewell is in the save. */
export const pipHome = (save: PipSave) => typeof save.pip.home === 'string';
/** The grandpa met (WORLD-28). */
export const grandpaMet = (save: PipSave) => save.pip.grandpa?.met === true;

/**
 * His meeting is due: English on, Pip not home yet, the grandpa not met, and a piece of the worlds 3-5 found - the first
 * of them brings him (1а), in the world where it was found.
 */
export const meetsGrandpa = (save: PipSave) =>
  save.english !== false && !pipHome(save) && !grandpaMet(save) && save.pip.pieces.some((n) => GRANDPA_PIECES.includes(n));

/** He stands beside Pip in `world`: English on, met, Pip not home yet, a world of his (not the worlds 1-2, not the hub). */
export const grandpaShown = (save: PipSave, world: string, today = dayKey(new Date())) =>
  save.english !== false && grandpaMet(save) && isGrandpaWorld(world) && (!pipHome(save) || visitHere(save, world, today));

/** His meeting is over: met for good. */
export function meetGrandpa(save: Save): void {
  save.pip.grandpa = { ...save.pip.grandpa, met: true };
}

/** His stories (VOICE-18, George): three a world, told one a tap, a new one a day in each world. */
export const STORIES: Readonly<Record<GrandpaWorld, readonly string[]>> = {
  sea: ['gp_story_sea_1', 'gp_story_sea_2', 'gp_story_sea_3'],
  sweet: ['gp_story_sweet_1', 'gp_story_sweet_2', 'gp_story_sweet_3'],
  sky: ['gp_story_sky_1', 'gp_story_sky_2', 'gp_story_sky_3'],
};

/** A new story of `world` waits today (`day`: dayKey): none told there today yet. */
/** The word each story is about: the picture she finds (./story-tap.ts; every one of the kinds of EN_KINDS). */
export const STORY_WORD: Readonly<Record<string, WordId>> = {
  gp_story_sea_1: 'crab', gp_story_sea_2: 'fish', gp_story_sea_3: 'shell',
  gp_story_sweet_1: 'cake', gp_story_sweet_2: 'ice_cream', gp_story_sweet_3: 'sweet',
  gp_story_sky_1: 'rainbow', gp_story_sky_2: 'cloud', gp_story_sky_3: 'sheep',
};
export const storyDue = (save: PipSave, world: string, day: string) => isGrandpaWorld(world) && save.pip.storyDay?.[world] !== day;

/**
 * The story of `world` to tell next: the first of its three not heard yet; all three heard - round again, from the first.
 * Null for a world without his stories.
 */
export function nextStory(save: PipSave, world: string): string | null {
  if (!isGrandpaWorld(world)) return null;
  const heard = new Set(save.pip.stories ?? []);
  return STORIES[world].find((id) => !heard.has(id)) ?? STORIES[world][0];
}

/**
 * `id` told in `world` on `day`: it is heard, and the world's story of the day is used. The round closed (the three
 * heard), the world's stories are forgotten but this one, so the next round starts after it.
 */
export function tellStory(save: Save, world: GrandpaWorld, id: string, day: string): void {
  const own = STORIES[world];
  let heard = (save.pip.stories ?? []).filter((s) => s !== id);
  if (own.every((s) => s === id || heard.includes(s))) heard = heard.filter((s) => !own.includes(s));
  save.pip.stories = [...heard, id];
  save.pip.storyDay = { ...save.pip.storyDay, [world]: day };
}

/** Pip's map is whole: every piece of the five (PLAY-43: "My map is ready!"). */
export const mapWhole = (save: PipSave) => MAP_PLACES.every((_, k) => save.pip.pieces.includes(k + 1));

/** The farewell is due at the Great Tree: the map whole, English on, Pip not home yet. */
export const farewellDue = (save: PipSave) => save.english !== false && mapWhole(save) && !pipHome(save);

/** Pip has flown home on `day` (the farewell played). */
export function flyHome(save: Save, day: string): void {
  save.pip.home = day;
}

/** Every this many days of play after the farewell (or the last visit) the two come to visit (2а). */
export const VISIT_EVERY = 3;

/**
 * A visit is due on `today`: Pip home, English on, not visited today, and `today` is at least the VISIT_EVERY-th day of
 * play since the last visit (or the farewell). `played`: the days of play the save knows (`playMinutes` keys with
 * minutes; only the last week is kept - a start older than it counts as long ago, and the visit is due).
 */
export function visitDue(save: PipSave, today: string, played: readonly string[]): boolean {
  if (!pipHome(save) || save.english === false || save.pip.visit === today) return false;
  const since = save.pip.visit ?? save.pip.home!;
  const days = new Set([...played.filter((d) => d > since && d <= today), today]);
  const oldest = [...played].sort()[0];
  if (oldest !== undefined && since < oldest) return true;
  return days.size >= VISIT_EVERY;
}

/** The visit of `today` played. */
export function visit(save: Save, today: string): void {
  save.pip.visit = today;
}

/**
 * The world the two wait in on a visit day (2а: a new story and a question): one of `worlds` (the ones she has finished),
 * the same all day - chosen by the day itself, not by chance, so a reload does not move them.
 */
export function visitWorld(today: string, worlds: readonly string[]): string | null {
  if (!worlds.length) return null;
  let h = 0;
  for (const ch of today) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return worlds[h % worlds.length];
}

/**
 * The days of play the save knows: the days of `playMinutes` with minutes in them (the last week; src/core/save.ts).
 */
export const playedDays = (save: Pick<Save, 'playMinutes'>): string[] => Object.keys(save.playMinutes ?? {}).filter((d) => (save.playMinutes[d] ?? 0) > 0);

/**
 * The two wait in `world` today (PLAY-44): Pip home, the visit of `today` played, and `world` the world of the day - one of
 * the worlds 3-5, where the grandpa has his stories and his questions (the plan's "one of the worlds she has been to":
 * every piece of the map, the three of them among them, was found before the farewell).
 */
export const visitHere = (save: PipSave, world: string, today: string) =>
  pipHome(save) && save.pip.visit === today && visitWorld(today, GRANDPA_WORLDS) === world;

/**
 * Pip stands at his place in `world` today: English on, met, and either not home yet or the two visit `world` today. In the
 * hub (no world of a visit) - only until the farewell.
 */
export const pipHere = (save: PipSave, world: string, today = dayKey(new Date())) =>
  save.english !== false && save.pip.met && (!pipHome(save) || visitHere(save, world, today));
