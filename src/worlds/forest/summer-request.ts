/**
 * Kolyuchka's request of the summer, «Ягоди» (WORLD-31, docs/worlds/seasons.md «Просьбы жителей»): once his chain is
 * done, in the forest's summer, he has picked wild strawberries for his little ones - two baskets before him, one with `a`
 * berries, over them the number of all there must be; how many go into the other (the composition of a number,
 * src/game/worldtasks/compose.ts, the show shared with the sky's «Годівничка»). Its hint is the show's own, the panel's
 * words of «Склад числа». The baskets lie on free ground before him, found the way Shustrik's boxes are (./autumn-request.ts
 * `acornsPlace`): no trunk a crown near the camera's way, the map's rim far, and off the maze he guards (its hedge is no
 * collider yet when the world is built). Solved, the dialogue gives the stars and the sticker of the map of the year
 * (src/game/dialogue.ts `SeasonAsk`), and two full baskets stand by him from then on (./summer-things.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { WorldScope } from '../../game/scope';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { COMPOSE_TOP_LEVEL, generateCompose, painted, showComposeInWorld, type ComposeLook } from '../../game/worldtasks/compose';
import type { GladesPlace } from '../../game/worldtasks/glades';
import { SECRET_CLEARINGS, inMaze } from './layout';
import { gladesPlace } from './spring-request';

/** The sticker's key of the forest's summer. */
export const SUMMER_KEY = 'forest:summer';
/** m round the middle of the baskets where no plant of the undergrowth grows in the summer (the tokens reach 3.4 m). */
export const BERRIES_CLEAR = 3.8;

const WICKER = '#c8975a', WICKER_DARK = '#9c6b3a', BERRY = '#d8323a', CALYX = '#3f8f3a', TOKEN_MAT = '#a7c957';
/** m: a basket - its opening's radius, its foot's, how high it stands. */
export const BASKET = { r: 0.58, foot: 0.46, h: 0.36 } as const;
/** m: the floor the berries lie on, under the rim. */
const FLOOR = BASKET.h - 0.06;

/**
 * A hedgehog's basket: a round one of wicker, wider at its opening, two darker bands woven round it and a rolled rim; no
 * handle (over the opening it would stand before the berries counted). Its opening at `BASKET.h`.
 */
export function basketGeometry(): THREE.BufferGeometry {
  const { r, foot, h } = BASKET, at = (y: number) => foot + ((r - foot) * y) / h;
  const parts = [
    // open at the top: a closed cylinder's lid stood over the berries counted (the forest's pass, 2026-12-13); the berries
    // lie on a floor just under the rim, a full basket
    painted(new THREE.CylinderGeometry(r, foot, h, 12, 1, true).translate(0, h / 2, 0), WICKER),
    // its inside over the floor (mirrored: its faces turned in)
    painted(new THREE.CylinderGeometry(r - 0.01, at(FLOOR) - 0.01, h - FLOOR, 12, 1, true).scale(-1, 1, 1).translate(0, (h + FLOOR) / 2, 0), WICKER_DARK),
    painted(new THREE.CircleGeometry(at(FLOOR), 12).rotateX(-Math.PI / 2).translate(0, FLOOR, 0), WICKER_DARK),
    painted(new THREE.CylinderGeometry(at(0.12) + 0.012, at(0.08) + 0.012, 0.05, 12, 1, true).translate(0, 0.1, 0), WICKER_DARK),
    painted(new THREE.CylinderGeometry(at(0.25) + 0.012, at(0.21) + 0.012, 0.05, 12, 1, true).translate(0, 0.23, 0), WICKER_DARK),
    painted(new THREE.TorusGeometry(r, 0.035, 4, 12).rotateX(Math.PI / 2).translate(0, h, 0), WICKER_DARK),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geo;
}

/**
 * A wild strawberry, about 0.23 m long (bigger than the sky's grain: at 0.19 m three in a basket were tips over its rim in
 * the forest's pass, 2026-12-13; nine of the top level still apart in a row of four):
 * a red faceted drop, its point down, a green star of a calyx on top.
 */
export function berryGeometry(): THREE.BufferGeometry {
  const parts = [
    painted(new THREE.ConeGeometry(0.1, 0.2, 6).rotateX(Math.PI).translate(0, 0.1, 0), BERRY),
    painted(new THREE.ConeGeometry(0.088, 0.035, 5).translate(0, 0.215, 0), CALYX),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geo;
}

/** The baskets and the berries of the show; the tokens on leaves. */
export const BERRY_LOOK: ComposeLook = { container: basketGeometry, item: berryGeometry, top: FLOOR, r: 0.46, mat: TOKEN_MAT };

/** m from Kolyuchka where the middle of the baskets may lie, nearest first. */
export const BERRIES_AT = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
/** m the camera's way keeps inside the map's circle (as Shustrik's boxes: ./autumn-request.ts ACORNS_EDGE). */
export const BERRIES_EDGE = 12;
/** m the baskets, their tokens and the camera's way keep off the maze's hedge. */
export const MAZE_OFF = 1.5;
/**
 * m of the camera's way kept clear behind the baskets: on a phone held upright the camera stands farther back than
 * sideways, and at 5.5 m the uprooted tree of the cave under the roots stood before the tokens (the forest's probe,
 * 2026-12-13).
 */
export const BERRIES_VIEW = 7.5;

/**
 * Where the baskets stand before Kolyuchka: the glades' way of finding free ground before a resident, all round him (the
 * maze lies straight before him), no trunk a crown near the camera's way, inside the map's rim, off the maze and the clearings of the
 * secrets (their mounds and trees are no colliders).
 */
export const berriesPlace = (n: Parameters<typeof gladesPlace>[0]): GladesPlace => gladesPlace(n, { at: BERRIES_AT, view: [1.5, BERRIES_VIEW], crown: 3, round: true,
  edge: BERRIES_EDGE, free: (x, z) => (inMaze(x, z, MAZE_OFF) || SECRET_CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.clear) ? -1 : Infinity) });

/** `at` - where the baskets stand, found once when the world was built (its undergrowth cleared there); none - found at the talk. */
export function createSummerRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>, at?: GladesPlace | null,
  made?: () => void): SeasonAsk {
  const run = async (n: Npc, level: number): Promise<TaskResult> => {
    const spec = generateCompose(level, g.rng);
    const res = await play(showComposeInWorld(g.scene, spec, at ?? berriesPlace(n), g.hooksFor(n.def.emoji),
      { groundY: g.groundY, reach: g.touch ? 70 : 46, scope, look: BERRY_LOOK }));
    // solved: his two full baskets stand by him at once (./summer-things.ts)
    if (res.solved) made?.();
    return res;
  };
  return {
    key: SUMMER_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => season.now === 'summer' && seasonsHere() && seasonAsked(),
    task: { skill: 'compose', inWorld: () => true, run },
    top: COMPOSE_TOP_LEVEL,
    ask: 'kolyuchka_berries_ask',
    thanks: 'kolyuchka_berries_thanks',
  };
}
