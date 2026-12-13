/**
 * Veterok's request of the spring, «Шпаківня» (WORLD-31, docs/worlds/seasons.md «Просьбы жителей»): once his chain is
 * done, in the islands' spring, the birds come back from the warm lands - a wedge of them, counted, goes into a
 * birdhouse by a perch before him, then more come and land on the perch; how many came in all (adding,
 * src/game/worldtasks/flock.ts, the show shared with the autumn's «Відліт птахів»; the question his own). Its hint is the
 * show's own, the panel's words of «Додавання». Solved, the dialogue gives the stars and the sticker of the map of the
 * year (src/game/dialogue.ts `SeasonAsk`), and his own birdhouse stands by him from the next entry (./spring-pack.ts).
 */
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldScope } from '../../game/scope';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { FLOCK_TOP_LEVEL, generateFlock, showFlockInWorld, type FlockLook } from '../../game/worldtasks/flock';
import type { Key } from '../../ui/strings';
import { flockPlace } from './autumn-request';
import { birdGeometry } from './creatures';
import { FLOWERS_MESH } from './life';

/** The key of the request: its cell on the map of the year (src/game/year-map.ts). */
export const SPRING_KEY = 'sky:spring';

/** The islands' birds; the newcomers sky-blue; a perch of light wood, the tokens on green leaves, a birdhouse of wood under a red roof. */
export const SPRING_FLOCK: FlockLook = {
  bird: birdGeometry, other: '#a8dcff', rail: '#9a7452', mat: '#8cc46a', house: { wall: '#e8c890', roof: '#d0604a' },
};

/** What hides while the task is open: the grass flowers, the lambs (./creatures.ts names its mesh `sky-${kind}`). */
export const TASK_HIDDEN: readonly string[] = [FLOWERS_MESH, 'sky-lamb'];

export function createSpringRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>): SeasonAsk {
  const run = (n: Npc, level: number): Promise<TaskResult> => {
    const spec = generateFlock('add', level, g.rng);
    const show = showFlockInWorld(g.scene, spec, flockPlace(n.def.x, n.def.z, n.def.heading), g.hooksFor(n.def.emoji),
      { groundY: g.groundY, reach: g.touch ? 70 : 46, scope, look: SPRING_FLOCK, question: 'veterok_birds_q' as Key });
    // the flowers of the pier's grass stand tall before the tokens (the autumn has them faded), and the pier's lambs graze
    // over the perch and the tokens (a lamb stood on a token, its number under the wool - 2026-12-13): both hidden while
    // it is open, the camera on the task sees nothing else of the islands
    const hide = TASK_HIDDEN.map((name) => g.scene.getObjectByName(name)).filter((o) => o !== undefined), was = hide.map((o) => o.visible);
    for (const o of hide) o.visible = false;
    return play(show).finally(() => hide.forEach((o, i) => { o.visible = was[i]; }));
  };
  return {
    key: SPRING_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => season.now === 'spring' && seasonsHere() && seasonAsked(),
    task: { skill: 'add', inWorld: () => true, run },
    top: FLOCK_TOP_LEVEL,
    ask: 'veterok_birds_ask',
    thanks: 'veterok_birds_thanks',
  };
}
