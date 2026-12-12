import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { Game } from '../../game/context';
import { levelFor } from '../../game/skills';
import type { WorldScope } from '../../game/scope';
import type { Npc, WorldTask } from '../../game/world';
import { forget, keep, keptOf } from '../../game/worldtasks/kept';
import type { WorldTaskPlayer } from '../../game/worldtasks/play';
import { generateRink, rinkLevel, showRinkInWorld, type RinkPlace, type RinkSpec } from '../../game/worldtasks/rink';
import { wordsAfter } from '../../game/task-words';
import { tf, type SpokenKey } from '../../ui/strings';
import { RINK } from './layout';
import { ownHints } from './words';

/**
 * Kovzanchyk's rink in the polar land (WORLD-36, src/game/worldtasks/rink.ts), the deed of his chain: he asks, the
 * conversation ends, and the field of ice opens when she comes to the rink - a background step ending in a task played
 * in the world, as the Sweet Land's gingerbread house is. The field is laid as he asks: its seed and level are kept in
 * the world's progress at once (`ws.tasks.rink`: [seed, level, ...the arrows]), so closing it - or leaving the world -
 * keeps the arrows where they lie (his «Я посторожу твої стрілки»). Slid to the fish, the step is done with no result:
 * the rink is written to no skill (the card WORLD-36); its level is the level of «Закономерности», only read. Then the
 * feather on the rink's far edge (the chain's `part`, ./index.ts FEATHERS) is hers to take.
 *
 * The lines (docs/worlds/world-6-lines.md), as the Sky Islands' route (../sky/ship.ts): Kovzanchyk asks as the field
 * opens, says "off I go" at a launch, laughs and comes back from a wrong stop (in place of the shared "try again", the
 * soft sound kept), is glad at the fish and keeps the arrows when she leaves (`kovzanchyk_rink_*`); the cat gives the
 * rink's own hints (`reserve_rink_hint_*`).
 */
/** The cat's hints at the rink, a rung each. */
export const RINK_HINTS = ['reserve_rink_hint_1', 'reserve_rink_hint_2', 'reserve_rink_hint_3'] as const;

/** The id of the step (not `house`: that is the number house, which stood in for it in step 1). */
export const RINK_STEP = 'rink';

/**
 * Where she stands to play: between two of the hummocks round the rink (./scenery.ts: eight, every eighth of a turn, 6.5 m
 * out), on the yard's side; she looks across the field from there.
 */
const STAND_A = -Math.PI / 2 + Math.PI / 8;
const STAND_D = 4.2;
const FACING = Math.atan2(-Math.cos(STAND_A), -Math.sin(STAND_A));
/** m: she comes this near the stand and the field opens; this far away and it may open again. */
const OPEN_R = 1.6, AGAIN_R = 3.2;

export interface RinkStep extends WorldTask {
  readonly spec: RinkSpec;
  update(dt: number, time: number, canMove: boolean): void;
  /** Where she has to go while the step waits: the stand before the rink, else null. */
  goal(): THREE.Vector3 | null;
  /** The walkthrough's move toward the rink (cheatWorld): true - one was made. */
  cheat(): boolean;
  dispose(): void;
}

export function createRink(g: Game, player: WorldTaskPlayer, scope: WorldScope): RinkStep {
  const { groundY, hero } = g;
  const before = new THREE.Vector3(RINK.x + Math.cos(STAND_A) * STAND_D, 0, RINK.z + Math.sin(STAND_A) * STAND_D);
  before.y = groundY(before.x, before.z);
  const at: RinkPlace = { x: RINK.x, z: RINK.z, y: groundY(RINK.x, RINK.z), facing: FACING };

  let spec!: RinkSpec, seed = 0, level = 1;
  /** The kept middle: [seed, level, ...the arrows (x, z, heading)]. */
  const kept = () => keptOf(g.ws, RINK_STEP);
  const lay = (s: number, l: number) => { seed = s; level = rinkLevel(l); spec = generateRink(level, createRng(`rink:${seed}`)); };
  const k0 = kept();
  if (k0.length >= 2) lay(k0[0], k0[1]); else lay(Math.floor(g.rng() * 1e6), levelFor(g.save, 'pattern'));
  const store = (arrows: readonly number[]) => { keep(g.ws, RINK_STEP, [seed, level, ...arrows]); g.persist(); };

  let on = false, owner: Npc | null = null, finished: () => void = () => {}, armed = true, playing = false;
  // On the way: a subtitle (`reserve_rink_way`, no voice of its own yet) under a recorded line; a tap on the bubble says it again.
  const WAY = 'task_go_2';
  const bubble = () => { g.speech.caption({ key: WAY, pri: 'story', hold: 0, speaker: '🐧', text: tf('reserve_rink_way', {}) }); };

  function play() {
    armed = false; playing = true;
    g.speech.caption(null);
    const hooks = ownHints(g.hooksFor('🐧'), RINK_HINTS);
    const show = showRinkInWorld(g.scene, spec, at, {
      ...hooks,
      prompt: (key) => { void g.speech.line(key as SpokenKey, 'task', 0, '🐧'); },
      wrong: () => { sfx('soft'); return g.speech.line('kovzanchyk_rink_stop', 'task', 0, '🐧'); },
    }, {
      reach: g.touch ? 70 : 46, scope, kept: kept().slice(2), keep: store, upright: (g.camera?.aspect ?? 1) < 1,
      prompt: 'kovzanchyk_rink_start', launch: () => { void g.speech.line('kovzanchyk_rink_go', 'task', 0, '🐧'); },
    });
    void g.task(() => player.play(show)).then(async (res) => {
      playing = false;
      // closed: he keeps the arrows for her
      if (!res.solved) { void g.speech.line('kovzanchyk_rink_exit', 'story', 0, '🐧').then(() => { if (on) bubble(); }); return; }
      await wordsAfter(g, 'kovzanchyk_rink_ok', '🐧');
      on = false;
      forget(g.ws, RINK_STEP);
      g.speech.caption(null);
      sfx('fanfare');
      g.sparks.burst(new THREE.Vector3(RINK.x, groundY(RINK.x, RINK.z) + 1.2, RINK.z), '#cfe9ff', 50, 4);
      g.persist();
      // no result handed on: the rink is written to no skill (the card WORLD-36)
      finished();
    });
  }

  return {
    skill: 'pattern',      // only read: the rink records nothing (the card WORLD-36)
    endsInWorld: true,
    get spec() { return spec; },
    start(n, done) {
      owner = n; finished = () => done(); armed = true;
      // a middle kept: that field, its arrows in their places; else a new one for the level of now
      if (kept().length < 2) lay(Math.floor(g.rng() * 1e6), levelFor(g.save, 'pattern'));
      on = true;
      store(kept().slice(2));
      bubble();
    },
    active: () => on,
    owner: () => (on ? owner?.def.id ?? null : null),
    reask: async () => { bubble(); },
    update(_dt, _time, canMove) {
      if (!on || playing) return;
      const hp = hero.root.position, d = Math.hypot(hp.x - before.x, hp.z - before.z);
      if (d > AGAIN_R) armed = true;
      if (!g.busy && g.speech.shown?.key !== WAY) bubble();
      if (canMove && armed && d < OPEN_R) play();
    },
    goal: () => (on && !playing ? before : null),
    cheat() {
      if (!on || playing) return false;
      if (!armed) {
        // closed before: she walks off first, out of AGAIN_R, and the next move brings her back
        const away = new THREE.Vector3(Math.cos(STAND_A), 0, Math.sin(STAND_A)).multiplyScalar(AGAIN_R + 1.5);
        hero.root.position.set(before.x + away.x, groundY(before.x + away.x, before.z + away.z), before.z + away.z);
        armed = true;
        return true;
      }
      hero.root.position.set(before.x, hero.root.position.y, before.z);
      return true;
    },
    dispose() {},
  };
}
