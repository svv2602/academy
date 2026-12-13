/**
 * Yasen's request of the spring, «Підсніжники» (WORLD-31 step 5, docs/worlds/seasons.md «Просьбы жителей»): once his
 * chain is done, in the forest's spring, the first snowdrops are up - where are more? Two glades of snowdrops before him
 * (src/game/worldtasks/glades.ts with the snowdrop's look), a task of «Порівняння» on her level: up to level 3 with the
 * flowers themselves; from level 4 (`DIGITS`) the comparison is of numbers and a sign on the card, as the first world's
 * glades do, the snowdrops of the spring's pack about her (the lead's word of 2026-12-12: her comparing is likely higher
 * than 3, the customer found her tasks too easy). Solved, the dialogue gives the stars and the
 * sticker of the map of the year (src/game/dialogue.ts `SeasonAsk`), and a ring of snowdrops grows round his foot from the
 * next entry (./season-pack.ts).
 */
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldScope } from '../../game/scope';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { DIGITS, generate as generateCompare } from '../../game/tasks/compare';
import { showTask } from '../../game/taskviews/panel';
import { showGladesInWorld, type GladesPlace } from '../../game/worldtasks/glades';
import { HALF, STREAM_HALF } from './layout';
import { colliders, pathDist, streamDist } from './terrain';
import { SNOWDROP } from './season-pack';

/** The sticker's key of the forest's spring. */
export const SPRING_KEY = 'forest:spring';
/**
 * m from Yasen where the middle between the two glades may lie, nearest first. Yasen is a great tree: nearer, his trunk
 * stands between the glades in the picture (looked at across them, towards him).
 */
export const GLADES_AT = [7, 8, 9] as const;
/** m round the middle of the glades where no plant of the undergrowth grows in the spring (both glades and their rims). */
export const GLADES_CLEAR = 3.8;
/** m of free ground round the glades' footprint: off the paths, the stream and what stands. */
export const GLADES_FREE = 0.6;

/**
 * Where the glades lie before Yasen: the first distance with free ground for both of them, at the turn round him with the
 * most of it, nearest his heading on a tie; looked at towards him. None free - straight before him at the nearest.
 * `o.at` - the distances to try (GLADES_AT); `o.view` - [from, to] m behind the middle, on the child's side: the way the
 * task's camera looks along (src/game/worldtasks/core.ts taskFrame, 3-4 m up), no trunk within GLADES_FREE + `o.crown` m
 * of it (a crown's reach: the camera stood in one, its leaves before the cards); `o.round` - every turn round him, not
 * only the half before him; `o.avoid` - round places the whole footprint keeps out of (another's call to play); `o.free` - a
 * margin of the world's own (negative - not there), for the footprint and the camera's way (a hedge not yet a collider).
 */
export function gladesPlace(n: Pick<Npc, 'pos'> & { def: Pick<Npc['def'], 'heading'> }, o: { at?: readonly number[]; view?: readonly [number, number]; crown?: number; round?: boolean; avoid?: readonly { x: number; z: number; r: number }[]; edge?: number; free?: (x: number, z: number) => number } = {}): GladesPlace {
  const margin = (x: number, z: number) => Math.min(pathDist(x, z) - 2.2, streamDist(x, z) - STREAM_HALF - 1.2,
    ...colliders.map((c) => Math.hypot(x - c.x, z - c.z) - c.r - 1.2), ...(o.avoid ?? []).map((c) => Math.hypot(x - c.x, z - c.z) - c.r), o.free?.(x, z) ?? Infinity);
  const crown = o.crown ?? 1;
  const trunks = (x: number, z: number) => Math.min(Infinity, ...colliders.map((c) => Math.hypot(x - c.x, z - c.z) - c.r - crown));
  const dists = o.at ?? GLADES_AT;
  // the map's rim: the camera's way stays `edge` inside the walkable circle, so that no frame looks past it into the dark
  const rim = (x: number, z: number) => (o.edge === undefined ? Infinity : HALF - o.edge - Math.hypot(x, z));
  for (const d of dists) {
    let best: GladesPlace | null = null, bm = GLADES_FREE;
    for (const k of o.round ? [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8] : [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      const a = n.def.heading + (k * Math.PI) / 8, x = n.pos.x + Math.sin(a) * d, z = n.pos.z + Math.cos(a) * d;
      const sx = Math.cos(a), sz = -Math.sin(a);
      let m = Infinity;
      for (const s of [-2.4, -1.2, 0, 1.2, 2.4]) for (const t of [-1, 0, 1]) m = Math.min(m, margin(x + sx * s + Math.sin(a) * t, z + sz * s + Math.cos(a) * t));
      // the camera's way: away from him (the child's side), as wide as the cards
      if (o.view) for (let t = o.view[0]; t <= o.view[1]; t += 0.75) for (const s of [-1.2, 0, 1.2]) { const px = x + sx * s + Math.sin(a) * t, pz = z + sz * s + Math.cos(a) * t; m = Math.min(m, trunks(px, pz), rim(px, pz), o.free?.(px, pz) ?? Infinity); }
      if (m > bm) { bm = m; best = { x, z, facing: a + Math.PI }; }
    }
    if (best) return best;
  }
  const h = n.def.heading;
  return { x: n.pos.x + Math.sin(h) * dists[0], z: n.pos.z + Math.cos(h) * dists[0], facing: h + Math.PI };
}
/** The highest level the request plays (from `DIGITS` on, on the card). */
export const SPRING_TOP = 5;

/** `at` - where the glades lie, found once when the world was built (its undergrowth cleared there); none - found at the talk. */
export function createSpringRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>, at?: GladesPlace | null): SeasonAsk {
  const run = (n: Npc, level: number): Promise<TaskResult> => {
    // numbers and a sign: the card (the dialogue records the result once, so not through the planner)
    if (DIGITS(level)) return showTask(generateCompare(level, g.rng), g.hooksFor(n.def.emoji));
    const show = showGladesInWorld(g.scene, generateCompare(level, g.rng), at ?? gladesPlace(n), g.hooksFor(n.def.emoji),
      { groundY: g.groundY, reach: g.touch ? 80 : 56, scope, flower: { colours: [SNOWDROP.bell], bell: true } });
    return play(show);
  };
  return {
    key: SPRING_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => season.now === 'spring' && seasonsHere() && seasonAsked(),
    task: { skill: 'compare', inWorld: () => true, run },
    top: SPRING_TOP,
    ask: 'yasen_snowdrops_ask',
    thanks: 'yasen_snowdrops_thanks',
  };
}
