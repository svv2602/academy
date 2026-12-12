import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { createRng } from '../../core/rng';
import { facets, mat } from '../../core/style';
import type { Game } from '../../game/context';
import { recordTask } from '../../game/skills';
import type { WorldScope } from '../../game/scope';
import type { Npc, WorldTask } from '../../game/world';
import type { ClockPlace } from '../../game/worldtasks/clock';
import { FEED_STEPS, faceTexture, generateFeeding, showFeedingInWorld, type FeedTime } from '../../game/worldtasks/feeding';
import { forget, keep, keptOf } from '../../game/worldtasks/kept';
import type { WorldTaskPlayer } from '../../game/worldtasks/play';
import { tellWhenQuiet, wordsFirst } from '../../game/task-words';
import { tf } from '../../ui/strings';
import { CLOCK, HOMES } from './layout';
import { ownHints } from './words';

/**
 * Babtsia Povilna's feeding clock by the oasis (WORLD-33, src/game/worldtasks/feeding.ts) as the deed of her chain: three
 * steps at the clock - a whole hour, half past, two hours later - each a task in the world recorded in «Час» as a panel
 * task would be; the clock as a whole in none, so the conversation is handed no result (as the Sky Islands' clock,
 * ../sky/clock.ts). After each step an animal of the desert comes to the feeder by the clock and stays. Done, feather 4
 * shows in the clock (WORLD-08): the step `part` that follows in her chain is taken there (`opened`).
 *
 * The steps done are kept in the world (`ws.tasks.feed`: the steps done, the seed of the three tasks): she may leave after
 * any, and coming back to the clock goes on with the next; a reload keeps them. Closed in the middle of a step, that step
 * opens again when she comes back to the clock.
 *
 * Povilna names each step before its question (`povilna_clock_step_*`), or - back after a pause - goes on where they
 * stopped (`povilna_clock_resume`); closed in the middle, she lets her rest (`povilna_clock_exit`); the cat says an animal
 * came to the feeder after each step but the last (`reserve_clock_came`) and gives the deed's own hints
 * (`reserve_clock_hint_*`), as the Sky Islands' clock (../sky/clock.ts). The bubble on the way is the world's subtitle
 * (`reserve_feed_way`, the steps done).
 */
/** The cat's hints at the clock, a rung each (docs/worlds/world-6-lines.md). */
export const CLOCK_HINTS = ['reserve_clock_hint_1', 'reserve_clock_hint_2', 'reserve_clock_hint_3'] as const;
/** Povilna's words before each step's question. */
const STEP_WORDS = ['povilna_clock_step_1', 'povilna_clock_step_2', 'povilna_clock_step_3'] as const;

/** The id of the step (not `time` nor `add`: those are the panel's, which stood in for it in step 1). */
export const FEED_STEP = 'feed';
/** m: before the clock this near the next step opens; this far she must go to open it again after a pause. */
export const OPEN_R = 2.2, AGAIN_R = 6;
/** m from the clock to the feeder, to the side: the camel calf's flank clear of the task's place. */
const FEEDER_SIDE = 4.2;
/** m: where the child stands to the clock, toward her side of it. */
const STAND = 2.6;

/** The clock's place: CLOCK, facing as the child comes from Povilna's home (the oasis) to it. */
export const FEED_AT = {
  x: CLOCK.x, z: CLOCK.z,
  facing: Math.atan2(CLOCK.x - HOMES.povilna.x, CLOCK.z - HOMES.povilna.z),
} as const;

/** The animals of the desert that come to the feeder, one a step: a fennec, a jerboa, a camel calf (grey-build shapes). */
const ANIMALS = [
  { body: '#e3c08a', size: 0.32, ears: 0.16 },
  { body: '#c9a46a', size: 0.22, ears: 0.12 },
  { body: '#b98a5a', size: 0.6, ears: 0.08 },
] as const;

export interface FeedingStep extends WorldTask {
  /** The steps done (0-3). */
  readonly done: number;
  /** The time the clock by the oasis shows: noon until a step is done, then the last feeding's. */
  readonly shows: FeedTime;
  /** A frame: the animals, the clock, a step opened before the clock. */
  update(dt: number, time: number, canMove: boolean): void;
  /** Where she goes next while the deed is on: the clock; else null. */
  goal(): THREE.Vector3 | null;
  /**
   * The walkthrough's move (`__game.cheat`): after step 1, once, a walk away out of AGAIN_R and back (the clock goes on
   * with step 2); else she stands before the clock and the next step opens. False when the deed is not on or a step is open.
   */
  cheat(): boolean;
  /** The chain is past the clock: every step done. */
  opened(done: boolean): void;
  dispose(): void;
}

/** `ready`: the clock is done - feather 4 is to show in it (the world sets its hint). */
export function createFeeding(g: Game, player: WorldTaskPlayer, scope: WorldScope, ready: () => void): FeedingStep {
  const { scene, hero } = g;
  const y0 = g.groundY(FEED_AT.x, FEED_AT.z);
  const at: ClockPlace = { ...FEED_AT, y: y0 };
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), sx = -Math.cos(at.facing), sz = Math.sin(at.facing);
  const stand = new THREE.Vector3(at.x - fx * STAND, 0, at.z - fz * STAND);
  stand.y = g.groundY(stand.x, stand.z);
  let stage = 0, seed = Math.floor(g.rng() * 1e6), shows: FeedTime = { h: 12, m: 0 };
  const k0 = keptOf(g.ws, FEED_STEP);
  if (k0.length === 4) { stage = k0[0]; seed = k0[1]; shows = { h: k0[2], m: k0[3] }; }
  const store = () => { keep(g.ws, FEED_STEP, [stage, seed, shows.h, shows.m]); g.persist(); };

  // the clock by the oasis: a post and a face that shows the last feeding (hidden while a step is open: the step draws its own)
  const clock = new THREE.Group();
  clock.name = 'feeding-clock';
  const postH = 0.95 - 0.72 + 0.1;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, postH, facets(0.2)), mat.wood());
  post.position.set(at.x, y0 + postH / 2, at.z);
  const dialMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, map: faceTexture(shows, false) });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.72, 40), dialMat);
  dial.position.set(at.x, y0 + 0.95, at.z); dial.rotation.y = at.facing + Math.PI;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.08, facets(1.5)).rotateX(Math.PI / 2), mat.wood('woodDark'));
  back.position.set(at.x + fx * 0.05, y0 + 0.95, at.z + fz * 0.05); back.rotation.y = at.facing;
  clock.add(post, dial, back);
  // the feeder: a long trough beside the clock, to the child's right, its animals out of the task's place (the row of
  // little clocks reaches 1.95 m to the side, the place 0.9 m more: src/game/worldtasks/clock.ts `extent`, blockers.ts)
  const trough = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.45), mat.wood());
  const feeder = new THREE.Vector3(at.x + sx * FEEDER_SIDE, 0, at.z + sz * FEEDER_SIDE);
  trough.position.set(feeder.x, g.groundY(feeder.x, feeder.z) + 0.13, feeder.z); trough.rotation.y = at.facing;
  clock.add(trough);
  scene.add(clock);
  g.ground.block(at.x, at.z, 0.4);
  g.ground.block(feeder.x, feeder.z, 0.7);
  const redraw = () => { const old = dialMat.map; dialMat.map = faceTexture(shows, false); dialMat.needsUpdate = true; old?.dispose(); };

  // the animals at the feeder: a body, a head, two ears each, one per step done
  const animals = ANIMALS.map((a, i) => {
    const m = new THREE.Group();
    m.name = `feeding-animal-${i}`;
    const coat = mat.cloth(a.body);
    const body = new THREE.Mesh(new THREE.SphereGeometry(a.size, facets(a.size * 2), Math.ceil(facets(a.size * 2) / 2)).scale(1, 0.75, 1.3), coat);
    body.position.y = a.size * 0.8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(a.size * 0.55, facets(a.size), Math.ceil(facets(a.size) / 2)), coat);
    head.position.set(0, a.size * 1.35, a.size * 1.05);
    m.add(body, head);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(a.ears * 0.45, a.ears * 1.6, 6), coat);
      ear.position.set(side * a.size * 0.3, a.size * 1.35 + a.size * 0.5, a.size * 0.95);
      m.add(ear);
    }
    const off = (i - 1) * 0.55;
    const p = new THREE.Vector3(feeder.x + sx * off - fx * 0.7, 0, feeder.z + sz * off - fz * 0.7);
    m.position.set(p.x, g.groundY(p.x, p.z), p.z);
    m.rotation.y = at.facing;      // facing the trough, away from the child
    m.visible = false;
    scene.add(m);
    return m;
  });

  let on = false, owner: Npc | null = null, finished: () => void = () => {}, armed = true, playing = false, left = false, paused = false, opens = 0;
  const WAY = 'go_next';
  const bubble = () => { g.speech.caption({ key: WAY, pri: 'story', hold: 0, speaker: '🐢', text: tf('reserve_feed_way', { n: stage }) }); };

  function open() {
    armed = false; playing = true;
    g.speech.caption(null);
    clock.visible = false;
    const step = stage + 1, rng = createRng(`feed:${seed}:${stage}`);
    const spec = generateFeeding(step, rng);
    // Povilna names the step, or goes on after a pause, before its question; the cat's hints of the clock
    const say = paused ? 'povilna_clock_resume' : STEP_WORDS[stage];
    paused = false;
    const mine = ++opens;
    const hooks = ownHints(wordsFirst(g, g.hooksFor('🐢'), say, '🐢', () => playing && opens === mine), CLOCK_HINTS);
    const show = showFeedingInWorld(scene, spec, at, hooks, { reach: g.touch ? 70 : 46, scope, stage: [step, FEED_STEPS] as const });
    void g.task(() => player.play(show)).then((res) => {
      playing = false; clock.visible = true;
      // closed in the middle: the clock waits, Povilna lets her rest; she comes back to it
      if (!res.solved) { paused = true; void g.speech.line('povilna_clock_exit', 'story', 0, '🐢').then(() => { if (on) bubble(); }); return; }
      // each step recorded in «Час», as a panel task would be
      recordTask(g.save, 'time', res.wrong, res.helped === true, { type: 'feeding' });
      shows = { ...spec.body.want }; redraw();
      stage++;
      sfx('chime'); g.sparks.burst(animals[stage - 1].position.clone().setY(animals[stage - 1].position.y + 0.8), '#ffe9a8', 24, 2);
      // an animal came to the feeder (the cat's word, after the step's own sounds)
      if (stage < FEED_STEPS) { store(); bubble(); void tellWhenQuiet(g, scope, 'reserve_clock_came', 'story'); return; }
      // the three feedings set: the clock done, feather 4 shows in it (Povilna's next step, `part`, is taken there);
      // the deed itself is recorded in no skill (the conversation is handed no result)
      on = false;
      forget(g.ws, FEED_STEP);
      ready();
      g.speech.caption(null);
      sfx('fanfare');
      g.persist();
      finished();
    });
  }

  return {
    skill: 'time', endsInWorld: true,
    get done() { return stage; },
    get shows() { return shows; },
    start(n, done) {
      owner = n; finished = () => done(); armed = true; on = true;
      store();
      bubble();
    },
    active: () => on,
    owner: () => (on ? owner?.def.id ?? null : null),
    reask: async () => { bubble(); },
    update(_dt, time, canMove) {
      for (const [i, m] of animals.entries()) {
        m.visible = i < stage;
        // the animals eat: a head bobbing over the trough
        if (m.visible) m.children[1].position.y = ANIMALS[i].size * (1.25 + 0.1 * Math.sin(time * 3 + i));
      }
      if (!on || playing) return;
      const hp = hero.root.position, d = Math.hypot(hp.x - stand.x, hp.z - stand.z);
      if (d > AGAIN_R) armed = true;
      if (!g.busy && g.speech.shown?.key !== WAY) bubble();
      if (canMove && armed && d < OPEN_R) open();
    },
    goal: () => (on && !playing ? stand : null),
    cheat() {
      if (!on || playing) return false;
      // after the first step, once: she goes away from the clock and comes back - it goes on with the next step
      if ((!left && stage === 1) || !armed) {
        left = true;
        const off = new THREE.Vector3(stand.x - fx * (AGAIN_R + 1.5), 0, stand.z - fz * (AGAIN_R + 1.5));
        hero.root.position.set(off.x, g.groundY(off.x, off.z), off.z);
        armed = true;
        return true;
      }
      hero.root.position.copy(stand);
      return true;
    },
    opened(done) {
      if (!done) return;
      stage = FEED_STEPS; on = false;
    },
    dispose() {
      scene.remove(clock, ...animals);
      dialMat.map?.dispose(); dialMat.dispose();
      clock.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
      for (const a of animals) a.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
    },
  };
}
