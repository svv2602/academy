/**
 * Mertsal's request of the autumn, «Відліт птахів» (WORLD-31, docs/worlds/seasons.md «Просьбы жителей»): once his chain
 * is done, in the islands' autumn, the birds are leaving for the warm lands - a flock over a perch before him, some of it
 * come down to rest on the perch, the rest fly on out of sight; how many flew on (taking away, the question his own, src/game/worldtasks/flock.ts, the show shared
 * with the spring's «Шпаківня»). Its hint is the show's own, the panel's words of «Віднімання». Solved, the dialogue gives
 * the stars and the sticker of the map of the year (src/game/dialogue.ts `SeasonAsk`), and the perch with the birds that
 * rested on it stands by him from the next entry (./autumn-pack.ts `perch`).
 */
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldScope } from '../../game/scope';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { FLOCK_TOP_LEVEL, generateFlock, showFlockInWorld, type FlockLook, type FlockPlace } from '../../game/worldtasks/flock';
import type { Key } from '../../ui/strings';
import { birdGeometry } from './creatures';

/** The key of the autumn of the Sky Islands in the map of the year (`save.year`): its sticker, the cat's word said. */
export const AUTUMN_KEY = 'sky:autumn';

/** m before Mertsal where the middle of the perch stands. */
export const FLOCK_AT = 3.4;

/** The islands' birds on a perch of the observatory's wood; those resting on it warm, as the leaves; the tokens on copper leaves. */
export const AUTUMN_FLOCK: FlockLook = { bird: birdGeometry, other: '#ffbf8a', rail: '#7a5a42', mat: '#c9884a' };

/** Where the perch of the task stands before a resident at x, z who looks `heading`: the child looks back at him. */
export function flockPlace(x: number, z: number, heading: number): FlockPlace {
  return { x: x + Math.sin(heading) * FLOCK_AT, z: z + Math.cos(heading) * FLOCK_AT, facing: heading + Math.PI };
}

export function createAutumnRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>): SeasonAsk {
  const run = (n: Npc, level: number): Promise<TaskResult> => {
    const spec = generateFlock('sub', level, g.rng);
    const show = showFlockInWorld(g.scene, spec, flockPlace(n.def.x, n.def.z, n.def.heading), g.hooksFor(n.def.emoji),
      { groundY: g.groundY, reach: g.touch ? 70 : 46, scope, look: AUTUMN_FLOCK, question: 'mertsal_birds_q' as Key });
    return play(show);
  };
  return {
    key: AUTUMN_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => season.now === 'autumn' && seasonsHere() && seasonAsked(),
    task: { skill: 'sub', inWorld: () => true, run },
    top: FLOCK_TOP_LEVEL,
    ask: 'mertsal_birds_ask',
    thanks: 'mertsal_birds_thanks',
  };
}
