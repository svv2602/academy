/**
 * The requests of the spring, the summer and the autumn of the kingdom (WORLD-31, docs/worlds/seasons.md «Просьбы
 * жителей»; the winter's snowman is in ./index.ts): each a task in the world before its resident, to the child's level of
 * its skill. Done, what was made stays in the world: in the pack of its season (./season-pack.ts), at once.
 * - the spring, «Писанка»: the queen's pysanka painted on one half - the mirror half of its pattern (`half`, «Patterns»);
 * - the summer, «Вінок на Купала»: the unicorn's wreath of flowers by a pattern (`wreath`, «Patterns» from level 2); made,
 *   it floats on the pond by her;
 * - the autumn, «Листя»: the deer's leaves to their heaps - by colour, from level 4 by colour and outline («Classification»).
 */
import type * as THREE from 'three';
import type { Game } from '../../game/context';
import type { Npc, WorldTask } from '../../game/world';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import type { TaskResult } from '../../game/taskviews/panel';
import type { WorldScope } from '../../game/scope';
import { ladder } from '../../game/tasks/types';
import { generate as generateSort, generateTwo } from '../../game/tasks/sort';
import { generateHalf, showHalfInWorld } from '../../game/worldtasks/half-show';
import { showSortInWorld } from '../../game/worldtasks/sort';
import { generateWreath, showWreathInWorld } from '../../game/worldtasks/wreath';
import { POND, WATER_Y, pathDist } from './terrain';
import { SHORE_R } from './pond';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { SpokenKey } from '../../ui/strings';

export const SPRING_KEY = 'fairy:spring', SUMMER_KEY = 'fairy:summer', AUTUMN_KEY = 'fairy:autumn';

interface Place { x: number; z: number; heading: number }
/**
 * m: the pysanka's halves before the queen. Upright the halves stand in two rows that reach back toward her: at 3.8 m her
 * head was on the task's place at level 4 (./year-requests.test.ts); 4.2 m is the least that holds it clear.
 */
export const EGG_AT = 4.4;
/** m: where the heroine watches from while a wide task is played - out from the resident, behind the camera. */
export const AWAY = 7;
/** m: the deer's leaves on the arc of her own sort (./index.ts SORT_ARC). */
export const LEAVES_AT = 3.6;

/** Where the queen's pysanka is played: before her, its halves facing the child (`facing` away from the child). */
export const eggPlace = (q: Place) => ({ x: q.x + Math.sin(q.heading) * EGG_AT, z: q.z + Math.cos(q.heading) * EGG_AT, facing: q.heading + Math.PI });
/** m: how far to the side of the task's place the made pysanka stands - off the path the queen faces. */
export const EGG_ASIDE = 2.4;
/** Where the painted pysanka stands once made: beside the place of the task, on the side farther from the path. */
export const eggMadeAt = (q: Place) => {
  const at = eggPlace(q), sx = Math.cos(q.heading), sz = -Math.sin(q.heading);
  const [a, b] = [1, -1].map((k) => ({ x: at.x + sx * EGG_ASIDE * k, z: at.z + sz * EGG_ASIDE * k, facing: at.facing }));
  return pathDist(a.x, a.z) >= pathDist(b.x, b.z) ? a : b;
};
/** Where the deer's leaves are played: the arc before her. */
export const leavesPlace = (q: Place) => ({ x: q.x + Math.sin(q.heading) * LEAVES_AT, z: q.z + Math.cos(q.heading) * LEAVES_AT, facing: q.heading });
/**
 * Where the sorted heaps lie once made: to her side, out of the arc of her sort (her chain's task, played again in the
 * days after) - a heap is a low mound the arc's pedestals must not stand in.
 */
export const HEAPS_SIDE = -3;
export const heapsMadeAt = (q: Place) => {
  // on her left: on her right a fern stands where they would lie (a picture of 2026-12-14)
  const sx = Math.cos(q.heading), sz = -Math.sin(q.heading);
  return { x: q.x + sx * HEAPS_SIDE + Math.sin(q.heading) * 0.6, z: q.z + sz * HEAPS_SIDE + Math.cos(q.heading) * 0.6, facing: q.heading };
};

/** m: the wreath before the unicorn (it is ~2 m across in the task). */
export const WREATH_AT = 3;
/** Where the unicorn's wreath is played: before her, the child looking across it to her. */
export const wreathPlace = (q: Place) => ({ x: q.x + Math.sin(q.heading) * WREATH_AT, z: q.z + Math.cos(q.heading) * WREATH_AT, facing: q.heading + Math.PI });
/** m: how far in from the shore the made wreath floats. */
export const FLOAT_IN = 1.6;
/**
 * rad: how far round the pond from the unicorn the made wreath floats. Straight before her it lies behind her from
 * wherever the child comes to her (she stands between the path and the water) - turned, it is seen beside her.
 */
export const FLOAT_TURN = 0.5;
/** Where the made wreath floats: on the pond, on the unicorn's side, FLOAT_IN in from its shore and FLOAT_TURN round. */
export const wreathMadeAt = (q: Place) => {
  const a = Math.atan2(q.x - POND.x, q.z - POND.z) + FLOAT_TURN, r = SHORE_R - FLOAT_IN;
  return { x: POND.x + Math.sin(a) * r, z: POND.z + Math.cos(a) * r, y: WATER_Y, facing: a };
};

export interface YearRequestsCtx {
  g: Game; scene: THREE.Scene; scope: WorldScope;
  /** Plays a show of the world (the shared player of ./index.ts). */
  play(n: Npc, show: WorldTaskShow): Promise<TaskResult>;
  /** Done: the pack of the season is built again with what was made (the sticker is written after the thanks). */
  made(key: string): void;
}

type Step = WorldTask & { run(n: Npc, level: number): Promise<TaskResult> };

export function createYearRequests(c: YearRequestsCtx) {
  const { g, scene, scope } = c;
  const reach = () => (g.touch ? 80 : 56);
  // the heroine beside a wide task is cut at the frame's edge on a phone: she watches from behind the camera meanwhile
  const watching = (at: { x: number; z: number }, h: number, played: Promise<TaskResult>) => {
    const hero = g.hero.root, beside = hero.position.clone(), x = at.x + Math.sin(h) * AWAY, z = at.z + Math.cos(h) * AWAY;
    hero.position.set(x, g.groundY(x, z), z);
    return played.finally(() => { hero.position.copy(beside); });
  };
  const done = (key: string) => (res: TaskResult) => { if (res.solved) c.made(key); return res; };

  const eggStep: Step = {
    skill: 'pattern',
    run: (n, level) => {
      const at = eggPlace({ x: n.pos.x, z: n.pos.z, heading: n.def.heading });
      // the hints are the cat's, of the Sweet Land's snowflake: they name no snowflake (the lead 2026-12-13)
      const spec = generateHalf(level, g.rng, { prompt: 'queen_egg_ask' as SpokenKey, way: 'sweet_snow_hint_1' as SpokenKey, together: 'sweet_snow_hint_2' as SpokenKey });
      const show = showHalfInWorld(scene, spec, at, g.hooksFor(n.def.emoji), { groundY: g.groundY, reach: reach(), scope, upright: (g.camera?.aspect ?? 1) < 1, look: 'egg' });
      return watching(at, n.def.heading, c.play(n, show)).then(done(SPRING_KEY));
    },
  };
  const wreathStep: Step = {
    skill: 'pattern',
    // «Закономірності» 2–5 (docs/worlds/seasons.md): a round of one flower has no pattern to read
    run: (n, level) => {
      const at = wreathPlace({ x: n.pos.x, z: n.pos.z, heading: n.def.heading });
      const spec = generateWreath(Math.max(2, level), g.rng, { prompt: 'unicorn_wreath_ask' as SpokenKey, way: 'fairy_wreath_hint_1' as SpokenKey, together: 'fairy_wreath_hint_2' as SpokenKey });
      const show = showWreathInWorld(scene, spec, at, g.hooksFor(n.def.emoji), { groundY: g.groundY, reach: reach(), scope, upright: (g.camera?.aspect ?? 1) < 1 });
      return watching(at, n.def.heading, c.play(n, show)).then(done(SUMMER_KEY));
    },
  };
  const leavesStep: Step = {
    skill: 'classify',
    run: (n, level) => {
      const at = leavesPlace({ x: n.pos.x, z: n.pos.z, heading: n.def.heading });
      const spec = {
        ...(level >= 4 ? generateTwo(level, g.rng) : generateSort(level, g.rng)),
        prompt: 'deer_leaves_ask' as SpokenKey,
        hint: ladder('fairy_leaves_hint_1' as SpokenKey, { key: 'fairy_leaves_hint_2' as SpokenKey, steps: [{ do: 'tryBaskets' }] }, [{ do: 'pulseNext' }]),
      };
      const show = showSortInWorld(scene, spec, at, g.hooksFor(n.def.emoji), { groundY: g.groundY, reach: g.touch ? 90 : 60, scope, look: 'leaves' });
      return c.play(n, show).then(done(AUTUMN_KEY));
    },
  };
  const on = (s: string) => () => season.now === s && seasonsHere() && seasonAsked();
  // no `ask`: the task's own question asks it (said once, not twice)
  return {
    queen: { key: SPRING_KEY, on: on('spring'), task: eggStep, top: 5, thanks: 'queen_egg_thanks' },
    unicorn: { key: SUMMER_KEY, on: on('summer'), task: wreathStep, top: 5, thanks: 'unicorn_wreath_thanks' },
    deer: { key: AUTUMN_KEY, on: on('autumn'), task: leavesStep, top: 5, thanks: 'deer_leaves_thanks' },
  } as const;
}
