import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import { levelFor, recordTask } from '../../game/skills';
import { measureOf } from '../../game/tasks/measure';
import { answerOf, showTask } from '../../game/taskviews/panel';
import type { Npc, WorldTask } from '../../game/world';
import { wordsFirst } from '../../game/task-words';
import { tf } from '../../ui/strings';
import { LANDS, type Place } from './layout';

/**
 * Shustriachka's sapling in the steppe (WORLD-35; docs/worlds/world-6.md «Задания, разыгранные в мире» item 5): she
 * gives an acorn, and the heroine plants it on the glowing place in the steppe. A sprout comes at once, by a ruler, and
 * the cat asks on the panel how many centimetres it is - written to the measures; answered, the step of the chain is done.
 * Then the sapling lives by the real days, as a bed does: on the first visit of each later day it is a stage taller, and
 * by it the same question waits until answered (the measures again); after its third stage the little oak gives shade
 * and Shustriachka moves to live under it. No timer; a question closed waits for her next coming.
 *
 * Kept in the world's mark `sapling` (src/game/marks.ts): `<stage>:<ask|ok>` since the day of that stage. The walkthrough's
 * lever (?debug) moves the stage's day back one (`dayBefore`), so the next visit is on a later day. Its walk by days is
 * the world's own pass of piece 10 (the lead's decision of 2026-12-11), before the world is published.
 *
 * The lines (docs/worlds/world-6-lines.md): Shustriachka's words before the sprout's question as it is planted, before
 * a later stage's question («Дубок підріс!»), and as she moves under the shade (`shustriachka_tree_*`); the question
 * itself is the panel's own, with its hints. The bubble is the world's subtitle (`reserve_sapling_way`).
 */

export const SAPLING_STEP = 'sapling';
export const SAPLING_MARK = 'sapling';
/** The stages: a sprout, a sapling, a little oak giving shade. */
export const STAGES = 3;
/** Where it is planted: the steppe's west, clear of the burrows, the mound and the sunflowers (./scenery.ts). */
export const PLANT_AT: Place = { x: LANDS.steppe.x - 8, z: LANDS.steppe.z + 6 };
/** m: she plants it this near the place; the stage's question comes this near it. */
export const PLANT_R = 1.4, ASK_R = 2.6;
/** Where Shustriachka lives under the oak once it gives shade: beside it, toward the yard. */
export const UNDER_OAK: Place = { x: PLANT_AT.x + 1.6, z: PLANT_AT.z + 1.2 };
/** m: the drawn height of each stage (the grey build's figure). */
const HEIGHT = [0, 0.35, 0.8, 1.6] as const;

export interface SaplingState { stage: number; answered: boolean; day: string }

/** The mark read: null - not planted (or a value of another kind). */
export function readSapling(m: { v: string; day: string } | null): SaplingState | null {
  const r = m ? /^([1-3]):(ask|ok)$/.exec(m.v) : null;
  return r ? { stage: Number(r[1]), answered: r[2] === 'ok', day: m!.day } : null;
}
export const saplingValue = (stage: number, answered: boolean) => `${stage}:${answered ? 'ok' : 'ask'}`;

/**
 * What a visit on `today` brings: a stage answered, below the last, on a later day - the next stage (its question waiting).
 * A question not answered holds the growth; a day not later (the clock back) brings nothing.
 */
export function nextStage(st: SaplingState | null, today: string): number | null {
  if (!st || !st.answered || st.stage >= STAGES || !(today > st.day)) return null;
  return st.stage + 1;
}
/** The oak gives shade: its last stage, answered. */
export const shady = (st: SaplingState | null) => !!st && st.stage >= STAGES && st.answered;

/** The day before `day` (YYYY-MM-DD). */
export function dayBefore(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export interface SaplingStep extends WorldTask {
  update(dt: number, time: number, canMove: boolean): void;
  /** Where she has to go: the place to plant while the step waits, the sapling while its question waits; else null. */
  goal(): THREE.Vector3 | null;
  /** The walkthrough's move: she is put on the place to plant (or by the sapling with a question). False - none. */
  cheat(): boolean;
  /**
   * ?debug: the stage's day moved back one and the day's growth taken now; the state as it is; where it grows (`at`), where
   * Shustriachka lives once it gives shade (`under`) and where she stands now (`home`) - the world's own pass of piece 10.
   */
  readonly debug: { nextDay(): void; state(): SaplingState | null; at: Place; under: Place; home(): Place };
  dispose(): void;
}

export function createSapling(g: Game, ws: WorldState, shustriachka: () => Npc): SaplingStep {
  const { scene, groundY, hero } = g;
  const at = new THREE.Vector3(PLANT_AT.x, groundY(PLANT_AT.x, PLANT_AT.z), PLANT_AT.z);
  const today = () => dayKey(new Date());
  const read = () => readSapling(markOf(ws, SAPLING_MARK));
  const write = (stage: number, answered: boolean, day: string) => {
    // a mark of the same value keeps its day: written whole, as the lever needs a day moved back kept
    ws.marks = { ...ws.marks, [SAPLING_MARK]: { v: saplingValue(stage, answered), day } };
    g.persist();
  };

  // the grey build's figures: the glow of the place, the plant (a stem and a crown scaled by its stage), its shade
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.85 }));
  glow.position.copy(at).setY(at.y + 0.04); glow.visible = false;
  const plant = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: '#7a5236', roughness: 0.9 }), leaf = new THREE.MeshStandardMaterial({ color: '#4fb04a', roughness: 0.85 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 1, 6).translate(0, 0.5, 0), bark);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1).translate(0, 1.1, 0), leaf);
  plant.add(stem, crown); plant.position.copy(at); plant.visible = false; plant.name = 'reserve-sapling';
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false }));
  shade.position.copy(at).setY(at.y + 0.03); shade.visible = false;
  scene.add(glow, plant, shade);

  let on = false, owner: Npc | null = null, finished: () => void = () => {}, asking = false, moved = false, said = false;
  const WAY = 'task_go_2';
  const bubble = () => { g.speech.caption({ key: WAY, pri: 'story', hold: 0, speaker: '🐿️', text: tf('reserve_sapling_way', {}) }); };

  function draw() {
    const st = read();
    glow.visible = on && !st;
    plant.visible = !!st;
    if (st) plant.scale.setScalar(HEIGHT[st.stage] / HEIGHT[STAGES]);
    shade.visible = shady(st);
    // under the oak once it gives shade: her home moves there (her talk spot is her place, read every frame)
    if (shady(st) && !moved) {
      moved = true;
      // the shade come in this visit, not a save that had it: she says she moves
      if (said) void g.speech.line('shustriachka_tree_shade', 'story', 0, '🐿️');
      const n = shustriachka(), p = new THREE.Vector3(UNDER_OAK.x, groundY(UNDER_OAK.x, UNDER_OAK.z), UNDER_OAK.z);
      n.pos.copy(p); n.actor.root.position.copy(p);
    }
  }

  /** The day's growth: a stage answered and a later day - the next one, its question waiting. */
  function check() {
    const st = read(), next = nextStage(st, today());
    if (next !== null) { write(next, false, today()); sfx('chime'); }
    draw();
  }

  /** The question of the ruler for the stage now: the measures; answered, the stage is answered (and the step done, the first). */
  async function ask() {
    const st = read();
    if (!st || st.answered || asking) return;
    asking = true;
    const q = measureOf('cm', Math.max(1, levelFor(g.save, 'measure')), createRng(`sapling:${st.stage}:${st.day}`));
    q.body.thing = '🌱';         // the sapling by the ruler
    // her words before the question: planted now, or a stage taller
    const words = st.stage === 1 ? 'shustriachka_tree_plant' : 'shustriachka_tree_grew';
    const res = await g.task(() => showTask(q, wordsFirst(g, g.hooksFor('🐿️'), words, '🐿️', () => asking)));
    asking = false;
    if (!res.solved) return;                 // closed: it waits for her next coming
    recordTask(g.save, 'measure', res.wrong, res.helped === true, answerOf(res));
    write(st.stage, true, st.day);
    draw();
    if (on) {
      on = false;
      g.speech.caption(null);
      sfx('fanfare');
      finished();
    }
  }

  check();
  // from here on the shade comes in her visit (the first draw put Shustriachka under an oak of the save in silence)
  said = true;

  return {
    skill: 'measure',     // the ruler's questions; planting itself records nothing
    start(n, done) {
      owner = n; finished = () => done();
      // planted and answered already (the chain's progress lost, the world's mark kept): the step is done at once
      if (read()?.answered) { done(); return; }
      on = true;
      bubble();
      draw();
    },
    active: () => on,
    owner: () => (on ? owner?.def.id ?? null : null),
    reask: async () => { if (read() && !read()!.answered) await ask(); else bubble(); },
    update(_dt, time, canMove) {
      glow.rotation.y = time;
      if (asking || g.busy) return;
      const st = read(), hp = hero.root.position, d = Math.hypot(hp.x - at.x, hp.z - at.z);
      if (on && !st) {
        if (g.speech.shown?.key !== WAY) bubble();
        if (canMove && d < PLANT_R) {
          write(1, false, today());
          sfx('chime'); g.sparks.burst(at.clone().setY(at.y + 0.3), '#7fd05a', 20, 3);
          draw();
          void ask();
        }
        return;
      }
      if (st && !st.answered && canMove && d < ASK_R) void ask();
    },
    goal: () => {
      const st = read();
      if (on && !st) return at;
      return st && !st.answered ? at : null;
    },
    cheat() {
      const st = read();
      if (asking || !((on && !st) || (st && !st.answered))) return false;
      hero.root.position.set(at.x, at.y, at.z);
      return true;
    },
    debug: {
      nextDay: () => { const m = markOf(ws, SAPLING_MARK); if (m) write(readSapling(m)!.stage, readSapling(m)!.answered, dayBefore(m.day)); check(); },
      state: () => read(),
      at: PLANT_AT, under: UNDER_OAK,
      home: () => { const p = shustriachka().pos; return { x: p.x, z: p.z }; },
    },
    dispose() {
      scene.remove(glow, plant, shade);
      for (const m of [glow, stem, crown, shade]) m.geometry.dispose();
      for (const m of [glow.material, bark, leaf, shade.material]) (m as THREE.Material).dispose();
    },
  };
}
