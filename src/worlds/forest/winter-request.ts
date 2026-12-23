/**
 * Shustrik's request of the winter, «Сліди на снігу» (WORLD-31 step 4, docs/worlds/seasons.md «Просьбы жителей»): once
 * his chain is done, in the forest's winter, he has hidden his nuts and the snow has covered them. It goes in two talks:
 * 1. he asks, and a line of his prints runs over the snow to 3-5 nuts (./tracks.ts, a search of its own beside his
 *    chain's) - the search records nothing (LEARN-02), its question «скільки?» goes to «Лічба»; counted, it is kept in
 *    the world's flags (she may leave and come back);
 * 2. back at him: «чиї це сліди?» - a big print on the snow before him and three cards (src/game/worldtasks/whose.ts, a
 *    task of «Класифікація», a look-alike from level 3). Solved, the dialogue gives the stars and the sticker of the map
 *    of the year (src/game/dialogue.ts `SeasonAsk`), and his heap of nuts lies by him from the next entry (./winter-pack.ts).
 */
import type * as THREE from 'three';
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { isWinter, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldScope } from '../../game/scope';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { TRAIL_ANIMALS, generateWhose, showWhoseInWorld } from '../../game/worldtasks/whose';
import { createTracks } from '../../game/prints';
import { createNutsSearch } from './tracks';
import { WINTER_KEY } from './winter-pack';

/** The world's flag: the nuts of the winter found and counted - the request's second talk is next. */
export const WINTER_COUNTED = 'winter_nuts_counted';
/** m before Shustrik where the cards of «чиї сліди?» stand. */
export const WHOSE_AT = 3.2;
/**
 * The stranger's trail while «чиї сліди?» is open, m in the cards' frame: from `from` to a side and `back` beyond the
 * cards (away from Shustrik) to `end` behind their middle; its prints at their size, a blue shade under them on the snow.
 */
export const STRANGER = { from: 6, back: 2.5, end: 0.9, step: 0.5, side: 0.1, halo: '#9fb4dc' } as const;

export interface WinterRequest {
  /** The dialogue's request of the season (src/game/dialogue.ts `SeasonAsk`). */
  readonly ask: SeasonAsk;
  /** The search of the nuts: its frame, the cat's sparkles to the next nut, the walkthrough's move. */
  update(dt: number, time: number, canMove: boolean): void;
  goal(): THREE.Vector3 | null;
  cheat(): boolean;
  readonly state: { readonly searching: boolean; readonly counted: boolean };
}

export function createWinterRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>): WinterRequest {
  const { ws } = g;
  const search = createNutsSearch(g, true);
  scope.own(() => search.tracks.dispose());
  const counted = () => ws.flags[WINTER_COUNTED] === true;
  const none = (): TaskResult => ({ solved: false, wrong: 0 });

  const run = async (n: Npc, level: number): Promise<TaskResult> => {
    if (!counted()) {
      // the first talk: the prints to the nuts; the question waiting (closed) is asked again
      if (search.state.active) { if (search.state.asking) await search.reask!(n); return none(); }
      search.start!(n, () => { ws.flags[WINTER_COUNTED] = true; g.persist(); });
      return none();
    }
    // the second: whose prints - before him on the snow
    const h = n.def.heading, x = n.pos.x + Math.sin(h) * WHOSE_AT, z = n.pos.z + Math.cos(h) * WHOSE_AT;
    const animal = TRAIL_ANIMALS[Math.floor(g.rng() * TRAIL_ANIMALS.length)];
    const show = showWhoseInWorld(g.scene, generateWhose(level, animal, g.rng), { x, z, y: g.groundY(x, z), facing: h + Math.PI }, g.hooksFor(n.def.emoji),
      { reach: g.touch ? 70 : 46, scope, prompt: () => {} });
    // the stranger's own prints, at its size, come out of the trees to behind the cards (the print before them is the
    // shared sample, larger: src/game/worldtasks/whose.ts)
    const bx = Math.sin(h), bz = Math.cos(h), sx = Math.cos(h), sz = -Math.sin(h);
    const trail = createTracks(g.scene, g.groundY, animal, { scale: 1, step: STRANGER.step, side: STRANGER.side, halo: STRANGER.halo });
    trail.lay([[
      { x: x + sx * STRANGER.from + bx * STRANGER.back, z: z + sz * STRANGER.from + bz * STRANGER.back },
      { x: x + bx * STRANGER.end, z: z + bz * STRANGER.end },
    ]]);
    try { return await play(show); } finally { trail.dispose(); }
  };

  const ask: SeasonAsk = {
    key: WINTER_KEY,
    // while the nuts are searched for he says his words of a meeting again; the search's question waits on the talk too
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => isWinter() && seasonsHere() && seasonAsked() && (!search.state.active || search.state.asking),
    task: { skill: 'classify', inWorld: () => true, run },
    top: 5,
    ask: () => (counted() ? 'shustrik_whose_ask' : 'shustrik_snow_ask'),
    thanks: 'shustrik_snow_thanks',
  };
  return {
    ask,
    update: (dt, time, canMove) => search.update(dt, time, canMove),
    goal: () => search.goal(),
    cheat: () => search.cheat(),
    get state() { return { searching: search.state.active, counted: counted() }; },
  };
}
