/**
 * The potions of the worlds act wherever she drinks them (the customer's «п.1-4 - делаем по рекомендации» of 2026-12-20,
 * point 2): before, an effect did something only by its world's place (./potion-place.ts) and showed sparkles anywhere
 * else. Now, for its minute (./supplies.ts), on any ground she walks (not in the water of the sea, where she swims):
 * - lightness (`light`): her jump goes twice as high (its speed × LIGHT_ANYWHERE); the Sweet Land's cake keeps its own
 *   higher jump (src/worlds/sweet/potion.ts LIGHT_JUMP): the bigger of the two acts;
 * - the bubble (`bubbles`): she is in a bubble - her fall is slow (no faster than BUBBLE_FALL), so a jump is long and she
 *   comes down like a parachute; in the sea the bubble keeps lifting her by the deep chest as before;
 * - the clouds (`cloud`): little clouds under her feet - stepping off a top she walks on at its height, the clouds sinking
 *   softly (CLOUD_SINK), and a jump pressed in the air puffs a new cloud under her and jumps again from it, up to CLOUD_UP
 *   over the ground; the walls and the edges of the world stop her as ever;
 * - the fireflies (`firefly`): a swarm by her that flies on towards the nearest of today's mysterious stars not solved, the
 *   find of the day or a find not taken (src/game/supplyfx.ts draws it; `fireflyGoal` chooses). Nothing shows an answer.
 * The places of the potions work as they did. Nothing is stored: the effects are the save's `effects` as before.
 */
import type { Save } from '../core/save';
import { left } from './supplies';

/** Her jump's speed times this with lightness: twice the height (the height goes with the square of the speed). */
export const LIGHT_ANYWHERE = Math.SQRT2;
/** m/s: no faster than this does she fall in the bubble. */
export const BUBBLE_FALL = 1.4;
/** m/s: the clouds under her sink this fast while she stands or walks on them. */
export const CLOUD_SINK = 0.35;
/** m: no higher than this over the ground under her does a cloud puff in the air. */
export const CLOUD_UP = 6;
/** m: she is on the clouds (they are drawn under her) when this much over the ground. */
export const ON_CLOUD = 0.25;

/** What of the potions acts on her walk now: none in the water (`swim`). */
export interface Walk { light: boolean; bubbles: boolean; cloud: boolean; firefly: boolean }
export function walkOf(s: Save | undefined, swim: boolean): Walk {
  if (!s) return { light: false, bubbles: false, cloud: false, firefly: false };
  if (swim) return { light: false, bubbles: false, cloud: false, firefly: left(s, 'firefly') > 0 };
  return { light: left(s, 'light') > 0, bubbles: left(s, 'bubbles') > 0, cloud: left(s, 'cloud') > 0, firefly: left(s, 'firefly') > 0 };
}

/**
 * The plays of the day that run on her jump or her run (the trampoline of the Sweet Land, the leap of the sky; the races
 * with the cat and the dolphin are told by src/game/cat-race.ts `catRaceOf`): while one plays, no potion bends her walk -
 * a play measures her own jump. Each play says so from its frame (`dayPlay`), and off when its world is left.
 */
const playing = new Set<string>();
export function dayPlay(key: string, on: boolean): void { if (on) playing.add(key); else playing.delete(key); }
export const dayPlaying = (): boolean => playing.size > 0;

/** What acts on her walk now, with what holds the potions off: the water, a task or a scene, a race, a play of the day. */
export function walkFor(s: Save | undefined, h: { swim: boolean; busy: boolean; race: boolean }): Walk {
  const w = walkOf(s, h.swim || h.busy);
  return h.race || dayPlaying() ? { light: false, bubbles: false, cloud: false, firefly: w.firefly } : w;
}

/** Her jump's speed scale: the world's own (`world`, WorldGround.jumpScale) or lightness, the bigger. */
export const jumpScaleOf = (w: Walk, world: number): number => Math.max(world, w.light ? LIGHT_ANYWHERE : 1);

/** Her speed upwards after a step of the fall: in the bubble never below −BUBBLE_FALL. */
export const bubbleFall = (w: Walk, vy: number): number => (w.bubbles ? Math.max(vy, -BUBBLE_FALL) : vy);

/** The clouds under her feet: the height she walks at while the potion acts. */
export interface CloudWalk {
  /** The height she stands at now: the ground under her, or the clouds' if higher. `y` her height, `dt` the frame. */
  floor(on: boolean, ground: number, y: number, dt: number): number;
  /** A jump pressed in the air: a cloud puffs under her (true: she jumps again from it). `relief` the ground under her. */
  airJump(on: boolean, y: number, relief: number): boolean;
  /** The clouds' height now; null - none. */
  readonly level: number | null;
}

export function createCloudWalk(): CloudWalk {
  let level: number | null = null;
  return {
    get level() { return level; },
    floor(on, ground, y, dt) {
      if (!on) { level = null; return ground; }
      // on the ground itself (or below where the clouds were): they start where she stands
      if (level === null || y <= ground + 1e-3 || ground >= level) level = Math.max(ground, Math.min(y, level ?? y));
      else level = Math.max(ground, level - CLOUD_SINK * dt);
      return Math.max(ground, level);
    },
    airJump(on, y, relief) {
      if (!on || y - relief > CLOUD_UP) return false;
      level = y;
      return true;
    },
  };
}

export interface XZ { readonly x: number; readonly z: number }
/** Where the fireflies fly: the nearest of the places given (today's unsolved stars, the find of the day, the finds not taken); null - none. */
export function fireflyGoal<P extends XZ>(hero: XZ, places: readonly P[]): P | null {
  let best: P | null = null, d = Infinity;
  for (const p of places) {
    const k = Math.hypot(p.x - hero.x, p.z - hero.z);
    if (k > 1.5 && k < d) { d = k; best = p; }
  }
  return best;
}

/** What the frame of the heroine (./player.ts) tells the pictures (./supplyfx.ts): she stands on the potion's clouds now. */
export const potionWalk = { onCloud: false };
