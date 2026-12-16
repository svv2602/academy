import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { propMaterial } from '../../core/materials';
import { makeGuest, type Guest } from '../../game/build/guests';
import { shapeGeometry } from '../../game/build/pieces';
import { plantGeometry, plantShape, PLANTS, type Stage } from '../../game/build/plants';
import type { Game } from '../../game/context';
import { earlyBedState, holdEarlyBed } from '../../game/early-bed-hold';
import { giveSeed, seedsOf, takeSeed } from '../../game/gifts';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import type { SpokenKey } from '../../ui/strings';
import { RIPE, SEED_STEP_S, bedCalls, bedShown, growSeedbed, rabbitCame, seedDue, seedbedOf, stepSeedbed, type Seedbed } from './early-bed-rules';
import { GLADE_WICKET } from './layout';
import { perform } from '../../game/hero-acts';

/**
 * «Своё» before the glade in the first world (./early-bed-rules.ts): the garden bed by the wicket to the glade - the cat's
 * seed at a quiet moment once the unicorn's chain is done, «Посадити» at the bed, it grows at once (a step every
 * SEED_STEP_S of game time in this world; a step on a later day too, for the beds planted before), the rabbit runs
 * up to it when it is ripe and she is near; the sparkles lead to the bed while the seed waits in her hands. Nothing is picked here: the bed moves to the glade after the finale (src/worlds/glade/early-move.ts).
 * Two meshes (the bed, its plant) and the rabbit's figure; no shadow but the rabbit's.
 */
/** Where the bed stands: beside the wicket, off the path to the arch, towards the start. */
export const SEEDBED = { x: GLADE_WICKET.x - 1.2, z: GLADE_WICKET.z + 1.6 };
/** m: «Посадити» shows with her this near the bed. */
export const SEEDBED_REACH = 1.5;
/** m: the rabbit runs up to the ripe bed once she is this near; m it starts from; m/s it runs. */
const RABBIT_NEAR = 10, RABBIT_FROM = 7, RABBIT_RUN = 3.2;

export interface EarlyBed {
  readonly spot: Spot;
  update(dt: number): void;
  /** Where the sparkles lead (the seed to plant, the rabbit to meet), else null. */
  goal(): THREE.Vector3 | null;
  /** The walkthrough's levers (`__game.earlyBed`, ?debug only). */
  readonly levers: { state(): { shown: boolean; due: boolean; held: boolean; bed: Seedbed | null; rabbit: boolean; seeds: number }; nextDay(): void; plant(): boolean; hold(): void; release(): void };
}

export function createEarlyBed(g: Game, scope: WorldScope): EarlyBed {
  const ws = g.ws as unknown as Parameters<typeof seedDue>[0];
  const flags = ws.flags as Record<string, unknown>;
  const mat = propMaterial(0, { roughness: 0.9, flatShading: true });
  const y = g.groundY(SEEDBED.x, SEEDBED.z);
  const bedMesh = new THREE.Mesh(shapeGeometry('bed').body, mat);
  bedMesh.position.set(SEEDBED.x, y, SEEDBED.z); bedMesh.receiveShadow = true; bedMesh.name = 'seedbed';
  const plantMesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  plantMesh.position.copy(bedMesh.position); plantMesh.name = 'seedbed-plant';
  let rabbit: Guest | null = null, t = 0;
  // the rabbit: where it rests by the bed; running up (`coming`) when the bed ripened in this visit; `seen` - it is by the bed
  const rest = new THREE.Vector3(SEEDBED.x + 0.9, g.groundY(SEEDBED.x + 0.9, SEEDBED.z + 0.3), SEEDBED.z + 0.3);
  let coming = false, seen = false, growT = 0;
  const startedRipe = rabbitCame(seedbedOf(ws)) && bedShown(ws);
  scope.own(() => {
    bedMesh.removeFromParent(); plantMesh.removeFromParent(); bedMesh.geometry.dispose(); plantMesh.geometry.dispose(); mat.dispose();
    if (rabbit) { rabbit.root.removeFromParent(); rabbit.dispose(); }
  });

  /** A word of the cat once in the game, at the next quiet moment (the world's flag `said_<key>`). */
  const asked = new Set<string>();
  const say = (key: SpokenKey, then?: () => void, still?: () => boolean) => {
    if (flags[`said_${key}`] || asked.has(key)) return;
    asked.add(key);
    g.speech.later(key, 1500, { life: Infinity, still, then: (done) => { asked.delete(key); if (done) { flags[`said_${key}`] = true; then?.(); g.persist(); } } });
  };

  let drawn = '';
  const draw = () => {
    const b = seedbedOf(ws), shown = bedShown(ws), key = `${shown}|${b?.plant}|${b?.steps}`;
    if (key === drawn) return;
    drawn = key;
    if (shown && !bedMesh.parent) g.scene.add(bedMesh);
    if (!shown) bedMesh.removeFromParent();
    plantMesh.geometry.dispose();
    plantMesh.geometry = b && shown ? plantGeometry(plantShape(b.plant, Math.min(RIPE, b.steps) as Stage)) : new THREE.BufferGeometry();
    if (b && shown && !plantMesh.parent) g.scene.add(plantMesh);
    if (!(b && shown)) plantMesh.removeFromParent();
    if (rabbit && !(shown && rabbitCame(b))) { rabbit.root.removeFromParent(); rabbit.dispose(); rabbit = null; }
  };
  // her first visit of a new day: a step on
  if (bedShown(ws) && growSeedbed(seedbedOf(ws), dayKey(new Date()))) g.persist();
  draw();
  const told = () => {
    const b = seedbedOf(ws);
    if (!bedShown(ws) || !b) return;
    if (b.steps >= 1) say('fairy_bed_sprout');
  };
  /** The rabbit comes to the ripe bed: at once (a bed ripe when the world was entered), else it runs up to her. */
  const rabbitIn = (run: boolean) => {
    rabbit = makeGuest('rabbit');
    const hp = g.hero.root.position, away = new THREE.Vector3(rest.x - hp.x, 0, rest.z - hp.z);
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    away.normalize();
    const from = run ? new THREE.Vector3(rest.x + away.x * RABBIT_FROM, 0, rest.z + away.z * RABBIT_FROM) : rest;
    rabbit.root.position.set(from.x, g.groundY(from.x, from.z), from.z);
    rabbit.root.rotation.y = run ? Math.atan2(-away.x, -away.z) : -Math.PI / 2;
    g.scene.add(rabbit.root);
    coming = run; seen = !run;
    if (run) sfx('pop');
    else say('fairy_bed_rabbit');
  };
  const rabbitArrived = () => {
    coming = false; seen = true;
    rabbit!.root.rotation.y = -Math.PI / 2;
    g.sparks.burst(rest.clone().setY(rest.y + 0.5), '#fff2a8', 18, 2);
    sfx('chime');
    say('fairy_bed_rabbit');
  };
  const grown = () => {
    g.persist(); draw(); told();
    g.sparks.burst(bedMesh.position.clone().setY(y + 0.4), '#c9ee7c', 16, 1.6);
    sfx('chime');
  };
  told();

  const plant = () => {
    const p = PLANTS.find((x) => (seedsOf(g.save)[x] ?? 0) > 0);
    if (!bedShown(ws) || seedbedOf(ws) || !p || !takeSeed(g.save, p)) return false;
    (ws as Record<string, unknown>).seedbed = { plant: p, steps: 0, day: dayKey(new Date()) } satisfies Seedbed;
    growT = 0; seen = false;
    g.persist(); draw();
    g.sparks.burst(bedMesh.position.clone().setY(y + 0.3), '#c9ee7c', 12, 1.4);
    sfx('pop');
    return true;
  };
  const spot: Spot = {
    pos: bedMesh.position, r: SEEDBED_REACH, label: 'fairy_bed_plant',
    on: () => bedShown(ws) && !seedbedOf(ws) && PLANTS.some((x) => (seedsOf(g.save)[x] ?? 0) > 0),
    run: () => { plant(); perform(['Plant', 'Water'], bedMesh.position); },
  };

  return {
    spot,
    goal: () => (bedCalls(ws, seedbedOf(ws), seedsOf(g.save).carrot ?? 0, seen || !!rabbit && !coming) ? bedMesh.position : null),
    update(dt) {
      // the unicorn's chain done: the cat's seed at a quiet moment - with it, the bed stands
      // (asked in the first frames, before ?debug's hold was set, the word goes unsaid while held: `still`)
      if (seedDue(ws) && !earlyBedState.held) say('fairy_bed_seed', () => { giveSeed(g.save, 'carrot'); flags.bed_seed = true; draw(); }, () => !earlyBedState.held && seedDue(ws));
      // the planted bed grows in the same game: a step every SEED_STEP_S in this world, she near it or not
      const b = seedbedOf(ws);
      if (bedShown(ws) && b && b.steps < RIPE) { growT += dt; if (growT >= SEED_STEP_S) { growT = 0; if (stepSeedbed(b, dayKey(new Date()))) grown(); } }
      // the ripe bed: the rabbit at once if it ripened before this visit, else it runs up when she is near
      if (!rabbit && bedShown(ws) && rabbitCame(b)) {
        if (startedRipe || seen) rabbitIn(false);
        else if (Math.hypot(g.hero.root.position.x - rest.x, g.hero.root.position.z - rest.z) < RABBIT_NEAR && !g.busy) rabbitIn(true);
      }
      if (rabbit) {
        t += dt;
        if (coming) {
          const p = rabbit.root.position, dx = rest.x - p.x, dz = rest.z - p.z, d = Math.hypot(dx, dz), step = RABBIT_RUN * dt;
          if (d <= step) { p.set(rest.x, rest.y, rest.z); rabbitArrived(); } else { p.x += dx / d * step; p.z += dz / d * step; p.y = g.groundY(p.x, p.z); rabbit.root.rotation.y = Math.atan2(dx, dz); }
          rabbit.pose('hop', t);
        } else rabbit.pose(t % 4 < 0.6 ? 'hop' : 'stand', t);
      }
      draw();
    },
    levers: {
      state: () => ({ shown: bedShown(ws), due: seedDue(ws), held: earlyBedState.held, bed: seedbedOf(ws) ? { ...seedbedOf(ws)! } : null, rabbit: !!rabbit?.root.parent, seeds: seedsOf(g.save).carrot ?? 0 }),
      // the next day, for the walkthrough: a step on, as her first visit of a new day gives
      nextDay: () => { if (stepSeedbed(seedbedOf(ws), dayKey(new Date()))) { growT = 0; grown(); } },
      plant,
      hold: () => holdEarlyBed(true),
      release: () => holdEarlyBed(false),
    },
  };
}
