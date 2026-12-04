/**
 * The three singing stones of the glade behind the waterfall (PLAY-62, the deferred episodes Д8, «маленькі перемени»; the
 * lead's «да» of 2026-12-04): inside the glade's ring, in an arc on the right of the old tree as she comes in - across the
 * glade from the crack of the drawing. By a stone the action button «🎵 Постукай»: the stone sings its note (do, mi, sol;
 * the big one low) and flashes. Any order, nothing wrong, no timer, no line. Once all three have sung in a visit, they sing
 * together one after another and the moss on them lights up - and stays lit: the world's mark `stones: sung`
 * (src/game/marks.ts), its tile on the book's page of what changed.
 *
 * Here the places and the course, pure: a test reads them in Node. The world draws them (./stones-play.ts).
 */
import * as THREE from 'three';
import type { Spot } from '../../game/player';
import { GLADE } from './layout';
import { GLADE_FACE } from './hiding';

/** A stone: its middle, its radius and height (m), its note (Hz). */
export interface Stone { readonly x: number; readonly z: number; readonly r: number; readonly h: number; readonly note: number }

/** rad round the glade's middle from its way out, m from the middle: the arc of the stones (on the right of the tree). */
const ARC = [1.05, 1.5, 1.95] as const, ARC_R = 2.6;
/** do, mi, sol (C5, E5, G5): the big stone the low one. */
export const STONE_NOTES = [523.25, 659.25, 783.99] as const;
const SIZES = [{ r: 0.62, h: 0.85 }, { r: 0.52, h: 0.7 }, { r: 0.44, h: 0.58 }] as const;

export const STONES: readonly Stone[] = ARC.map((a, i) => ({
  x: GLADE.x + Math.sin(GLADE_FACE + a) * ARC_R, z: GLADE.z + Math.cos(GLADE_FACE + a) * ARC_R, ...SIZES[i], note: STONE_NOTES[i],
}));

/** m from a stone's middle: the reach of its button (the stone nearest to her has it). */
export const KNOCK_R = 1.5;
/** m from the glade's middle: nearer, the stones are drawn (the first world's budget of draw calls). */
export const SHOW_R = 12;
/** s of game time: after the third stone, the pause before they sing together, and between their notes then. */
export const CHORD_WAIT_S = 0.6, CHORD_STEP_S = 0.35;

/** The moss on the stones as a visit begins: lit (1) once they have sung together in an earlier one (the mark's value). */
export const mossAtStart = (mark: string | null | undefined): number => (mark === 'sung' ? 1 : 0);

/** The stone whose button shows with her at (x, z): the nearest one within KNOCK_R, or -1. */
export function stoneInReach(x: number, z: number): number {
  let best = -1, bd = KNOCK_R;
  STONES.forEach((s, i) => { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = i; } });
  return best;
}

/**
 * The stones' one action button (src/game/player.ts Spot): at the stone nearest to her, its reach KNOCK_R; `run(i)` knocks
 * on that stone. Moved where she is as the button is weighed - `on` is asked before the reach (spotInReach) - so the
 * button of a frame and the stone it knocks on are always the same one, also in the first frame by the next stone: the
 * frame's button comes before the world's update, and a spot left at the stone she came from dropped the knock (red
 * world1 on 9509cc8d).
 */
export function stoneSpot(hero: { readonly x: number; readonly z: number }, y: number, run: (i: number) => void): Spot {
  const spot: Spot = {
    pos: new THREE.Vector3(STONES[0].x, y, STONES[0].z), r: 0, label: 'fairy_stone_knock',
    on: () => {
      const i = stoneInReach(hero.x, hero.z), s = STONES[i < 0 ? 0 : i];
      spot.pos.set(s.x, y, s.z);
      spot.r = i < 0 ? 0 : KNOCK_R;
      return i >= 0;
    },
    run: () => run(stoneInReach(hero.x, hero.z)),
  };
  return spot;
}

/**
 * A visit's course: which stones have sung, and the song of all three (`chord`: s of game time since it was due, null -
 * not yet). Pure: the world and the test drive it.
 */
export interface StonesVisit { readonly sung: readonly boolean[]; readonly chord: number | null; readonly done: boolean }
export const newVisit = (): StonesVisit => ({ sung: [false, false, false], chord: null, done: false });

/** She knocks on stone `i`: it sings (the world plays its note); the third of a visit makes the song of all three due. */
export function knock(v: StonesVisit, i: number): StonesVisit {
  const sung = v.sung.map((s, k) => s || k === i);
  return { sung, chord: v.chord ?? (!v.done && sung.every(Boolean) ? 0 : null), done: v.done };
}

/**
 * Game time passes: returns the visit and the stones to sing now (their notes of the song of all three, one after another).
 * When its last note is sung the song is `done` (once a visit).
 */
export function step(v: StonesVisit, dt: number): { v: StonesVisit; sing: number[] } {
  if (v.chord === null || v.done) return { v, sing: [] };
  const was = v.chord, now = was + dt, sing: number[] = [];
  for (let k = 0; k < STONES.length; k++) {
    const at = CHORD_WAIT_S + k * CHORD_STEP_S;
    if (was < at && now >= at) sing.push(k);
  }
  const done = now >= CHORD_WAIT_S + (STONES.length - 1) * CHORD_STEP_S;
  return { v: { sung: v.sung, chord: done ? null : now, done }, sing };
}
