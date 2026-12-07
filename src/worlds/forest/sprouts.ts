/**
 * Shustrik's accidental forest (a story of a deed; the customer's word of 2026-12-07 ≈14:42 «давай делаем все по
 * очереди», 19:36 «тексты ок, предел 13 и 9, три места, сценой»; the scene: ./sprouts-play.ts): the places and the days, pure.
 *
 * Shustrik hid his nuts for the winter and forgot them, as always. Once his chain is done, a green tail sticks out of each
 * of his three caches: «Здається, мій сніданок росте». Two are aside of his tracks (the path from the grove to the Ash),
 * one right on it - she moves it to one of three places she picks: by the brook, at the edge of the grove, by the Ash's
 * glade. On a later day all three are saplings; on a day after that, as she comes to the grove, he walks the hedgehog
 * among them (the scene) - «Цей ліс ми виростили вдвох. Я відповідав за те, щоб забути горіхи» - and the little trees stay.
 * A step comes on the first visit of a day later than the day of the step before (the rule of the beds); nothing grows
 * before she has moved the one on the path. The world's mark `sprouts` (src/game/marks.ts): `<place>:<stage>`.
 */
import { DEFAULT_SCALE, SCALE, ZONES, type Place } from './layout';

/** The world's mark and its stages: moved (the day she moved it), saplings (a later day), toured (the walk with the hedgehog). */
export const SPROUTS_MARK = 'sprouts';
export type PlantPlace = 'brook' | 'edge' | 'ash';
export type Stage = 'moved' | 'saplings' | 'toured';
export const PLACES: readonly PlantPlace[] = ['brook', 'edge', 'ash'];
export const STAGES: readonly Stage[] = ['moved', 'saplings', 'toured'];

/** A place a step off its zone, the offset stretched with the map (as the easel's, ./layout.ts EASEL). */
const off = (z: Place, dx: number, dz: number): Place => ({ x: z.x + dx * (SCALE / DEFAULT_SCALE), z: z.z + dz * (SCALE / DEFAULT_SCALE) });
const G = ZONES.grove;

/**
 * His three caches, east of the grove by his tracks: one right on the path (13 m from the grove's middle, the one she
 * moves), two 4 m aside of it on either side. Clear of the trees, the stream, the owlet's places, Pip's notes, the stars,
 * the secrets and every character's talk (./sprouts.test.ts).
 */
export const ON_PATH = off(G, 13.2, 0.8);
export const ASIDE: readonly Place[] = [off(G, 11.2, -3.2), off(G, 9.2, 4.8)];
/** The three places she may move it to: by the brook (north of the bridge), at the grove's north edge, on the Ash's glade. */
export const PLANT_AT: Readonly<Record<PlantPlace, Place>> = {
  brook: off(G, 29.2, -5.2),
  edge: off(G, -6.8, -9.2),
  ash: off(ZONES.ash, -11.2, -3.2),
};
/** m: the reach of the button by the sprout on the path, by a place to plant; his first word as she comes this near him. */
export const SPROUT_R = 1.4, PLANT_R = 2.2, HI_R = 7;
/** m: the reach of a character's talk spot (src/game/talk-spot.ts `talkSpot`): no button of the scene overlaps it. */
export const TALK_R = 3.0;
/** m from the path's sprout: further than this with it in her hands, it goes back to its place (the Ash's place, 46 m, and a margin). */
export const CARRY_MAX = 52;
/** m from Shustrik: the walk with the hedgehog starts once she is this near (on the day it is due). */
export const TOUR_R = 12;
/** Where the hedgehog comes into the grove from (the way from the maze, out of sight of the glade) and goes back to. */
export const HEDGEHOG_IN = off(G, -2.8, -13.2);

export interface State { place: PlantPlace; stage: Stage; day: string }
/** The mark read: null - not begun (or a value of another kind: read as not begun). */
export function readState(m: { v: string; day: string } | null): State | null {
  if (!m) return null;
  const parts = m.v.split(':'), [p, s] = parts;
  return parts.length === 2 && PLACES.includes(p as PlantPlace) && STAGES.includes(s as Stage) ? { place: p as PlantPlace, stage: s as Stage, day: m.day } : null;
}
export const valueOf = (place: PlantPlace, stage: Stage) => `${place}:${stage}`;

/**
 * What a visit on `today` brings: moved a day later - saplings; saplings a day later - the walk with the hedgehog due
 * (it starts as she comes to him: `tour`). A day not later (the clock back) brings nothing.
 */
export function dayStep(st: State | null, today: string): 'saplings' | 'tour' | null {
  if (!st || !(today > st.day)) return null;
  return st.stage === 'moved' ? 'saplings' : st.stage === 'saplings' ? 'tour' : null;
}

/** The day before `day` (YYYY-MM-DD): the walkthrough's lever moves the step's day back, so today is a later one. */
export function dayBefore(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Where the three little trees stand: the two aside of the path and the one where she moved it (null - still on the path). */
export function treesAt(st: State | null): Place[] {
  return [...ASIDE, st ? PLANT_AT[st.place] : ON_PATH];
}
/** The walk with the hedgehog: from his way in, by the two trees aside and the path's free place. */
export function tourRoute(): Place[] {
  return [ASIDE[0], ON_PATH, ASIDE[1]];
}
