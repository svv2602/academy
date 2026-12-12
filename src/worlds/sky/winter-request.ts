/**
 * Chirika's request of the winter, «Годівничка» (WORLD-31, docs/worlds/seasons.md «Просьбы жителей»): once her chain is
 * done, in the islands' winter, the birds are hungry - two feeders before her, one with `a` grains, over them the number
 * of all there must be; how many grains go into the other (the composition of a number, src/game/worldtasks/compose.ts,
 * the show shared with the forest's «Ягоди»). Its hint is the show's own, the panel's words of «Склад числа». Solved, the
 * dialogue gives the stars and the sticker of the map of the year (src/game/dialogue.ts `SeasonAsk`), and the two feeders
 * stand by her mailbox from the next entry (./winter-pack.ts `feeders`).
 */
import * as THREE from 'three';
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { isWinter, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldScope } from '../../game/scope';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { COMPOSE_TOP_LEVEL, generateCompose, painted, showComposeInWorld, type ComposeLook, type ComposePlace } from '../../game/worldtasks/compose';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The key of the winter of the Sky Islands in the map of the year (`save.year`): its sticker, the cat's word said. */
export const WINTER_KEY = 'sky:winter';

/** m before Chirika's mailbox where the middle of the two feeders stands. */
export const FEEDER_AT = 3.2;

const WOOD = '#b0703c', RIM = '#8a5a3a', SNOW_CAP = '#eef1ff', GRAIN = '#4a3a30', TOKEN_MAT = '#8fa3d9';   // a token's mat: winter blue, apart from the snow and under the bloom (white ones melted into it at q2)
/** m: a feeder - its tray's width and depth, how high it stands, its rim. */
export const FEEDER = { w: 1.1, d: 0.8, h: 0.42, rim: 0.08 } as const;

/** A feeder: a tray with a low rim on a short post, a line of snow along its back rim; its opening at `FEEDER.h`. */
export function feederGeometry(): THREE.BufferGeometry {
  const { w, d, h, rim } = FEEDER, t = 0.05, base = h - rim;
  const parts = [
    painted(new THREE.CylinderGeometry(0.06, 0.08, base - t, 6).translate(0, (base - t) / 2, 0), RIM),
    painted(new THREE.BoxGeometry(w, t, d).translate(0, base - t / 2, 0), WOOD),
    // the rim: front, back, left, right
    painted(new THREE.BoxGeometry(w, rim, 0.04).translate(0, base + rim / 2, d / 2 - 0.02), RIM),
    painted(new THREE.BoxGeometry(w, rim, 0.04).translate(0, base + rim / 2, -d / 2 + 0.02), RIM),
    painted(new THREE.BoxGeometry(0.04, rim, d).translate(w / 2 - 0.02, base + rim / 2, 0), RIM),
    painted(new THREE.BoxGeometry(0.04, rim, d).translate(-w / 2 + 0.02, base + rim / 2, 0), RIM),
    // snow on the back rim (away from the child: the grains in the tray stay in sight)
    painted(new THREE.BoxGeometry(w + 0.04, 0.05, 0.08).translate(0, h + 0.02, -d / 2 + 0.02), SNOW_CAP),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geo;
}

/**
 * A grain: a sunflower seed, a dark faceted drop lying on its side, about 0.19 m long - nine of the top level counted
 * one by one on a phone held upright (0.14 m read as specks there, 2026-12-12), yet apart in a row of four (./compose.ts).
 */
export function grainGeometry(): THREE.BufferGeometry {
  const seed = new THREE.IcosahedronGeometry(0.08, 0).scale(1.4, 0.7, 0.9);
  seed.computeBoundingBox();
  return painted(seed.translate(0, -seed.boundingBox!.min.y, 0), GRAIN);
}

/** The feeders and the grains of the show; the tokens on little clouds. */
export const FEEDER_LOOK: ComposeLook = { container: feederGeometry, item: grainGeometry, top: FEEDER.h - FEEDER.rim, r: 0.42, mat: TOKEN_MAT };

/** Where the two feeders of the task stand before a resident at x, z who looks `heading`: the child looks back at her. */
export function feederPlace(x: number, z: number, heading: number): ComposePlace {
  return { x: x + Math.sin(heading) * FEEDER_AT, z: z + Math.cos(heading) * FEEDER_AT, facing: heading + Math.PI };
}

export function createWinterRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>): SeasonAsk {
  const run = (n: Npc, level: number): Promise<TaskResult> => {
    const spec = generateCompose(level, g.rng);
    const show = showComposeInWorld(g.scene, spec, feederPlace(n.def.x, n.def.z, n.def.heading), g.hooksFor(n.def.emoji),
      { groundY: g.groundY, reach: g.touch ? 70 : 46, scope, look: FEEDER_LOOK });
    return play(show);
  };
  return {
    key: WINTER_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => isWinter() && seasonsHere() && seasonAsked(),
    task: { skill: 'compose', inWorld: () => true, run },
    top: COMPOSE_TOP_LEVEL,
    ask: 'chirika_feed_ask',
    thanks: 'chirika_feed_thanks',
  };
}
