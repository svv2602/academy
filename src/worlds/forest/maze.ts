import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { Game } from '../../game/context';
import { uSnow } from '../../game/season';
import { coverScene } from '../../game/snow';
import { levelFor } from '../../game/skills';
import type { Npc, WorldTask } from '../../game/world';
import { forget, keep, keptOf } from '../../game/worldtasks/kept';
import { BUSH_R, generateMaze, layMaze, mazeLevel, mazeWalk, showMaze, type MazeGeo, type MazeShow, type MazeSpec, type MazeWalk } from '../../game/worldtasks/maze';
import { tf } from '../../ui/strings';
import { MAZE_FRAME, MAZE_IN, inMaze } from './layout';
import { colliders } from './terrain';

/**
 * The hedgehog's maze of paths (WORLD-14, src/game/worldtasks/maze.ts) as the step of its chain: a step in the
 * background, like Shustrik's nuts - the talk ends, she walks into the maze herself and out of it whenever she likes.
 * The forks are passed by walking the way that goes on with the pattern; the end of the last lane is the step done
 * (the fifth leaf lies just past it). The maze goes to no skill (the customer's decision 2026-11-18): the level of
 * "Patterns" is only read, for the number of forks and ways.
 *
 * Its middle is kept in the world's progress (`ws.tasks.maze`: forks passed, the seed of its patterns, its level):
 * the same maze stands there next time, and walking in by the way in brings her to the last fork passed. After 40 s
 * without a fork passed the cat's sparkles lead to the right way (`goal`). The grey build speaks no line of its own: the
 * bubble is a subtitle under the recorded "what comes next?" (`t_pattern`) with the forks passed.
 */

export const MAZE = 'maze';
/** s without a fork passed before the cat's sparkles lead to the right way. */
export const STUCK = 40;
/** rad: the least pitch of the camera behind her inside the maze: nearly from above, the maze read as a board (behind her elsewhere 0.36; a task's frame 0.8). */
export const PITCH = 0.9;
/** m: the camera's distance behind her inside the maze (out of it the camera's own, about 6 on a phone). */
export const DIST = 8;
/**
 * s of game time the cat's word of the glowing path may wait for the end of "try again": six - the line it waits
 * behind is two seconds long, and a word about a path said after she has walked on is about nothing.
 */
export const GLOW_LIFE = 6;

export interface MazeStep extends WorldTask {
  /** The maze that stands in the forest now (its description, its paths, the judge of her walking). */
  readonly spec: MazeSpec;
  readonly geo: MazeGeo;
  readonly walk: MazeWalk;
  /** The maze in the scene now (its rings and stones; the tests and the walkthrough). */
  readonly show: MazeShow | null;
  /** A frame: her walking judged (while the step is on), the glow, coming in again by the way in. */
  update(dt: number, time: number, canMove: boolean): void;
  /** The right way at the fork ahead (or the end) once she has walked a while without passing a fork; else null. */
  goal(): THREE.Vector3 | null;
  /**
   * The walkthrough's move (one per call, `__game.cheat`): to the first fork, a wrong way taken there on purpose and
   * back, twice - the second lights the right way and the cat says so; the walkthrough stands at the fork until that
   * word has had its turn (a call then moves nothing) -, the right way; after half the forks out of the maze and in
   * again by the way in (she must come back at the last fork passed); on to the end. False when the step is not on.
   */
  cheat(): boolean;
  /** The cat's word of the glowing path (VOICE-17): how many times it was asked for and how many of them it was said. */
  readonly glowWord: { readonly asked: number; readonly said: number };
  dispose(): void;
}

/** `walked`: the maze was walked through before (the step done) - with no middle kept, it stands with every row full. */
export function createMaze(g: Game, walked: () => boolean = () => false): MazeStep {
  const { scene, groundY, hero, sparks } = g;
  let show: MazeShow | null = null, mine: { x: number; z: number; r: number }[] = [];
  let spec!: MazeSpec, geo!: MazeGeo, walk!: MazeWalk, seed = 0, level = 1;
  let mine2 = false, minePitch = false;            // the camera's distance is the maze's (set by it, given back by it)
  let on = false, owner: Npc | null = null, finished: () => void = () => {}, idle = 0, inside = false, glowTold = -1;
  /** The cat's word of the glowing path: asked, said, and whether one waits for its quiet moment now. */
  const glowWord = { asked: 0, said: 0, waits: false };
  // a wrong way taken (its fork, its way): its stone hops toward the ring once she is back at the fork
  let refused: { k: number; w: number } | null = null;

  /** The maze of `seed` on `level` in the scene (the old one taken away, its bushes out of the colliders). */
  function build(s: number, l: number, passed: number) {
    show?.dispose();
    for (const c of mine) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }
    seed = s; level = mazeLevel(l);
    spec = generateMaze(level, createRng(`maze:${seed}`));
    geo = layMaze(spec, MAZE_FRAME);
    walk = mazeWalk(geo, passed);
    // the forks passed show their rows full: the right stone in its ring (also after a reload)
    show = showMaze(scene, spec, geo, groundY, walk.passed);
    // a maze laid anew after the winter has covered the world (./index.ts) takes its snow itself: it looks as the one
    // that stood there from the entry
    if (uSnow.value) coverScene(show.group);
    refused = null;
    mine = geo.walls.map((b) => ({ x: b.x, z: b.z, r: BUSH_R }));
    colliders.push(...mine);
  }
  const kept = () => keptOf(g.ws, MAZE);
  const stored = () => keep(g.ws, MAZE, [walk.passed, seed, level]);
  // the maze kept from last time stands as it was; else one for the level of now (a new one is laid at the step's start)
  const k0 = kept();
  if (k0.length === 3) build(k0[1], k0[2], k0[0]);
  else build(Math.floor(g.rng() * 1e6), levelFor(g.save, 'pattern'), walked() ? Infinity : 0);

  const bubble = () => {
    g.speech.caption({ key: 't_pattern', pri: 'task', hold: 0, speaker: '🦔', text: tf('forest_maze', { n: walk.passed, of: spec.forks.length }) });
  };
  const at = (p: { x: number; z: number }) => hero.root.position.set(p.x, groundY(p.x, p.z), p.z);
  const burst = (p: { x: number; z: number }, color: string, n = 18) => sparks.burst(new THREE.Vector3(p.x, groundY(p.x, p.z) + 0.6, p.z), color, n, 3);

  function end() {
    on = false; idle = 0;
    forget(g.ws, MAZE);
    g.speech.caption(null);
    g.persist();
    finished();
  }

  // the walkthrough's moves, in order (see `cheat`)
  let plan: (() => void)[] = [];
  const planFor = () => {
    const out: (() => void)[] = [];
    const f0 = walk.passed, half = Math.ceil(spec.forks.length / 2);
    for (let k = f0; k < spec.forks.length; k++) {
      const f = geo.forks[k], wrong = f.ways.find((w) => !w.right), right = f.ways.find((w) => w.right)!;
      out.push(() => at(f.at));
      // the wrong way's farthest point, round its bush (its first points are nearer the fork than a way is taken)
      const far = wrong && wrong.line.reduce((b, p) => (Math.hypot(p.x - f.at.x, p.z - f.at.z) > Math.hypot(b.x - f.at.x, b.z - f.at.z) ? p : b));
      if (k === f0 && far) out.push(() => at(far), () => at(f.at), () => at(far), () => at(f.at));
      out.push(() => at(right.line[1]));
      if (k + 1 === half && half < spec.forks.length) out.push(() => at({ x: MAZE_IN.x + 4, z: MAZE_IN.z }), () => at(geo.trunk[1]));
    }
    out.push(() => at(geo.end));
    return out;
  };

  return {
    skill: 'pattern',     // only read: the maze records nothing (the customer's decision 2026-11-18)
    get spec() { return spec; },
    get geo() { return geo; },
    get walk() { return walk; },
    get show() { return show; },
    start(n, done) {
      owner = n; finished = done; idle = 0;
      const k = kept();
      // a middle kept: that maze goes on; else a new one for the level of now (she stands by the hedgehog, outside it)
      if (k.length !== 3) build(Math.floor(g.rng() * 1e6), levelFor(g.save, 'pattern'), 0);
      on = true; plan = [];
      stored(); g.persist();
      bubble();
    },
    active: () => on,
    begun: () => kept().length === 3 && inMaze(hero.root.position.x, hero.root.position.z),
    owner: () => (on ? owner?.def.id ?? null : null),
    reask: async () => { bubble(); },
    update(dt, time, canMove) {
      show?.update(time, on && walk.glow ? walk.passed : -1);
      // between its hedges the camera looks down steeper: the row of the pattern and the ways of the fork ahead show
      // past her and over the hedge (src/game/camera.ts camPitchMin)
      const within = inMaze(hero.root.position.x, hero.root.position.z);
      // only its own pitch is taken back (the cave sets one too, ./secrets.ts)
      if (within) { g.camPitchMin = PITCH; minePitch = true; } else if (minePitch) { g.camPitchMin = null; minePitch = false; }
      // and from farther back: the row of the pattern and the ways of the fork in one look (the camera's own distance out)
      if (within) { g.camOverride = DIST; mine2 = true; } else if (mine2) { g.camOverride = null; mine2 = false; }
      if (!on) return;
      if (!g.busy && g.speech.shown?.key !== 't_pattern') bubble();
      idle += dt;
      const hp = hero.root.position, was = inside;
      inside = inMaze(hp.x, hp.z);
      if (!canMove) return;
      // walked in by the way in with forks passed: on from the last of them
      // walked out with forks passed: Kolyuchka keeps the place, and says so (once a way out)
      if (was && !inside && walk.passed > 0) void g.speech.line('kolyuchka_maze_exit', 'story', 0, '🦔');
      if (!was && inside && walk.passed > 0 && Math.hypot(hp.x - geo.trunk[1].x, hp.z - geo.trunk[1].z) < 3) {
        const p = walk.resumeAt();
        void g.speech.line('kolyuchka_maze_resume', 'story', 0, '🦔');
        burst(hp, '#fff2a8');
        at(p);
        burst(p, '#fff2a8', 30);
        return;
      }
      // back at the fork from a wrong way: its stone hops toward the ring and goes back - nothing more
      if (refused && refused.k === walk.passed) {
        const f = geo.forks[refused.k];
        if (Math.hypot(hp.x - f.at.x, hp.z - f.at.z) < 1.2) { show?.refuse(refused.k, refused.w); refused = null; }
      }
      const r = walk.step(hp.x, hp.z);
      if (r === 'right') {
        idle = 0; refused = null;
        // the right way's stone jumps into the ring of its row, the sound of a right answer as it lands
        show?.fill(walk.passed - 1, () => sfx('good'));
        burst(hp, '#7ff0b0', 24);
        stored(); g.persist();
        bubble();
        if (walk.passed === spec.forks.length) return;
      } else if (r === 'wrong') {
        refused = { k: walk.passed, w: walk.taken };
        void g.hooksFor('🦔').wrong();        // the soft sound and the cat's "try again", the rule of every task (core.ts)
        // the second wrong way at a fork lights the right one (walk.glow): the cat points to it, once a fork
        // (a hint in the very frame of "try again", a line of a task, was turned away by the planner: it waits for the end
        // of that line instead, VOICE-17 - and not long: seconds later it is about nothing)
        if (walk.glow && glowTold !== walk.passed) {
          glowTold = walk.passed; glowWord.asked++; glowWord.waits = true;
          g.speech.later('forest_maze_glow', 4000, { life: GLOW_LIFE, then: (said) => { glowWord.waits = false; if (said) glowWord.said++; } });
        }
      } else if (r === 'end') {
        burst(hp, '#7ff0b0', 40);
        end();
      }
    },
    goal() {
      if (!on || idle < STUCK) return null;
      const f = geo.forks[walk.passed];
      const p = f ? f.ways.find((w) => w.right)!.line[1] : geo.end;
      return new THREE.Vector3(p.x, groundY(p.x, p.z), p.z);
    },
    get glowWord() { return glowWord; },
    cheat() {
      if (!on) return false;
      if (glowWord.waits) return true;      // at the fork until the cat's word of the glowing path has had its turn
      if (!plan.length) plan = planFor();
      const move = plan.shift();
      if (!move) return false;
      move();
      return true;
    },
    dispose() {
      if (minePitch) { g.camPitchMin = null; minePitch = false; }
      if (mine2) { g.camOverride = null; mine2 = false; }
      show?.dispose(); show = null;
      for (const c of mine) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }
      mine = [];
    },
  };
}
