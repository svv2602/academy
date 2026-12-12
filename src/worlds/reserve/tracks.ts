import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { Game } from '../../game/context';
import { along, lengthOf, upTo, type TrailPoint } from '../../game/trail';
import { createTracks } from '../../game/prints';
import { levelFor, recordTask } from '../../game/skills';
import type { WorldScope } from '../../game/scope';
import { measureOf } from '../../game/tasks/measure';
import { answerOf, showTask } from '../../game/taskviews/panel';
import type { Npc, WorldTask } from '../../game/world';
import { forget, keep, keptOf } from '../../game/worldtasks/kept';
import type { WorldTaskPlayer } from '../../game/worldtasks/play';
import { TRAIL_ANIMALS, generateWhose, showWhoseInWorld, type TrailAnimal, type WhoseSpec } from '../../game/worldtasks/whose';
import { wordsAfter, wordsFirst } from '../../game/task-words';
import { tf } from '../../ui/strings';
import { LANDS } from './layout';
import { ownHints } from './words';

/**
 * Burmylo's tracks in the forest (docs/worlds/world-6.md «Задания, разыгранные в мире» item 1, the sequel of WORLD-15):
 * he asks, the conversation ends, and a trail of an animal's prints runs from him into the forest with a short branch to
 * each of 3-5 finds (tufts of its fur); she walks into a find to take it. At the last one the animal itself stands, and
 * the task in the world «Чий це слід?» opens (../../game/worldtasks/whose.ts): three cards with prints, the animal's is
 * right - written to «Класифікація». From the second level of the measures the cat then asks on the panel how many
 * centimetres a step of it is, by a ruler - written to the measures. The search itself is written nowhere (LEARN-02).
 * A background step of the chain, as the forest's nuts: done once both are answered.
 *
 * The trail is laid as he asks: its seed and the level are kept in the world's progress at once (`ws.tasks.tracks`:
 * [seed, level, finds taken, the cards answered]), so leaving the world keeps the trail and what was found.
 *
 * The lines (docs/worlds/world-6-lines.md): Burmylo sends her along the trail as it is laid, asks «whose» at its end,
 * is pleased with the cards and asks for the ruler before its question (`burmylo_tracks_*`); the cat gives the cards'
 * own hints (`reserve_tracks_hint_*`). The bubble on the way is the world's subtitle (`reserve_tracks_way`).
 */
/** The cat's hints at the cards, a rung each. */
export const TRACKS_HINTS = ['reserve_tracks_hint_1', 'reserve_tracks_hint_2', 'reserve_tracks_hint_3'] as const;

export const TRACKS_STEP = 'tracks';

/** How many finds by the level of «Класифікація» (3-5). */
export const findsFor = (level: number) => (level <= 2 ? 3 : level <= 4 ? 4 : 5);
/** m: walking this near a find takes it; a find lies this far off the trail, at the end of its branch. */
export const FIND_R = 1.0, OFF = 2.2;
/** m: the cards stand this far beyond the last find, along the trail; the animal this far to their side. */
const CARDS_AHEAD = 2.6, ANIMAL_SIDE = 2.6;
/** m: she comes this near the last find and the cards open; this far away and they may open again. */
const OPEN_R = 1.4, AGAIN_R = 3.0;
/** The fur of each animal and its body in the grey build. */
const FUR: Record<TrailAnimal, string> = { hare: '#c9b9a3', lis: '#d9752b', roe: '#a8754a', boar: '#5b4a3f', badger: '#8c8c8c' };

/** The trail from Burmylo into the forest: a few bends round the forest's middle, by the seed (m, on the ground). */
export function trailOf(home: TrailPoint, seed: number): TrailPoint[] {
  const rng = createRng(`trail:${seed}`), f = LANDS.forest;
  const a0 = Math.atan2(home.z - f.z, home.x - f.x), turn = rng() < 0.5 ? 1 : -1;
  const out: TrailPoint[] = [home];
  // in toward the middle, round it on a circle of 6-8 m, then out toward the forest's edge: the cards at the end stand
  // clear of the oak in its middle (./scenery.ts) and of its crown
  let a = a0;
  for (let i = 0; i <= 4; i++) {
    a = a0 + turn * (i / 4) * Math.PI * 0.75;
    const r = i === 0 ? 8.5 : 6 + rng() * 2;
    out.push({ x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r });
  }
  a += turn * 0.12;
  out.push({ x: f.x + Math.cos(a) * 10.5, z: f.z + Math.sin(a) * 10.5 });
  return out;
}

export interface TracksStep extends WorldTask {
  /** The search now: on, the animal, the finds (where, taken), the cards answered, the question of the ruler waiting. */
  readonly state: { active: boolean; animal: TrailAnimal; finds: { at: THREE.Vector3; taken: boolean }[]; carded: boolean; asking: boolean };
  update(dt: number, time: number, canMove: boolean): void;
  /** The next find not taken, else the last one (the cards there), while the step waits; else null. */
  goal(): THREE.Vector3 | null;
  /** The walkthrough's move: she is put on the next find, or brought back to the cards. False - none to make. */
  cheat(): boolean;
  dispose(): void;
}

export function createTracksStep(g: Game, player: WorldTaskPlayer, scope: WorldScope): TracksStep {
  const { scene, groundY, hero } = g;
  let trailKind: TrailAnimal = 'hare';
  let tracks = createTracks(scene, groundY, trailKind);
  const state: TracksStep['state'] = { active: false, animal: 'hare', finds: [], carded: false, asking: false };
  const furGeo = new THREE.SphereGeometry(0.14, 8, 6).scale(1.2, 0.7, 1);
  let furMat = new THREE.MeshStandardMaterial({ color: FUR.hare, roughness: 1 });
  const findMeshes: THREE.Mesh[] = [];
  let animal: THREE.Group | null = null, spec: WhoseSpec | null = null;
  let seed = 0, level = 1, owner: Npc | null = null, finished: () => void = () => {}, armed = true, playing = false;
  let end = new THREE.Vector3(), facing = 0;

  const kept = () => keptOf(g.ws, TRACKS_STEP);
  const store = () => { keep(g.ws, TRACKS_STEP, [seed, level, state.finds.filter((f) => f.taken).length, state.carded ? 1 : 0]); g.persist(); };
  const taken = () => state.finds.filter((f) => f.taken).length;

  const WAY = 'task_go_2';
  const bubble = () => {
    g.speech.caption({ key: WAY, pri: 'story', hold: 0, speaker: '🦡', text: tf('reserve_tracks_way', { n: taken(), of: state.finds.length }) });
  };

  /** A grey animal: a body of its fur, a head, ears by its kind (the models come with the look). */
  function animalFigure(kind: TrailAnimal): THREE.Group {
    const a = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: FUR[kind], roughness: 0.9 });
    const big = kind === 'roe' ? 1.5 : kind === 'boar' ? 1.2 : 1;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.25 * big, 10, 8).scale(1, 0.8, 1.4), mat); body.position.y = 0.3 * big;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15 * big, 10, 8), mat); head.position.set(0, 0.48 * big, 0.3 * big);
    a.add(body, head);
    const ear = (x: number, h: number, w: number) => { const e = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), mat); e.position.set(x, 0.6 * big + h / 2, 0.28 * big); a.add(e); };
    if (kind === 'hare') { ear(-0.05, 0.3, 0.04); ear(0.05, 0.3, 0.04); }
    else if (kind === 'lis') { ear(-0.08, 0.12, 0.05); ear(0.08, 0.12, 0.05); }
    else if (kind === 'roe') { ear(-0.1, 0.18, 0.03); ear(0.1, 0.18, 0.03); body.position.y = 0.55; head.position.y = 0.9; }
    else { const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8).rotateX(Math.PI / 2), mat); snout.position.set(0, 0.45 * big, 0.45 * big); a.add(snout); }
    a.name = 'reserve-trail-animal';
    return a;
  }

  function clear() {
    for (const m of findMeshes) scene.remove(m);
    findMeshes.length = 0;
    if (animal) { scene.remove(animal); animal.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); animal = null; }
    tracks.lay([]);
  }

  /** Lays the trail of `seed` at `l`: the prints, the finds (the first `got` taken already), the animal at its end. */
  function lay(s: number, l: number, got: number, carded: boolean, from: TrailPoint) {
    clear();
    seed = s; level = l;
    const rng = createRng(`tracks:${seed}`);
    state.animal = TRAIL_ANIMALS[Math.floor(rng() * TRAIL_ANIMALS.length)];
    if (state.animal !== trailKind) { tracks.dispose(); trailKind = state.animal; tracks = createTracks(scene, groundY, trailKind); }
    furMat.dispose(); furMat = new THREE.MeshStandardMaterial({ color: FUR[state.animal], roughness: 1 });
    const count = findsFor(level), line = trailOf(from, seed), len = lengthOf(line);
    const spots = along(line, Array.from({ length: count }, (_, i) => (len * (i + 1)) / count - (i === count - 1 ? 0.01 : 0)));
    const branches: TrailPoint[][] = [];
    state.finds = spots.map((p, i) => {
      // the last find lies on the trail's end; the others on a short branch to a side
      const side = i === count - 1 ? 0 : rng() < 0.5 ? -1 : 1;
      const q = { x: p.x + p.dz * OFF * side, z: p.z - p.dx * OFF * side };
      if (side) { g.ground.resolve(q, 0.5); branches.push([{ x: p.x, z: p.z }, q]); }
      const m = new THREE.Mesh(furGeo, furMat);
      m.position.set(q.x, groundY(q.x, q.z) + 0.1, q.z);
      m.visible = i >= got;
      scene.add(m); findMeshes.push(m);
      return { at: m.position.clone(), taken: i < got };
    });
    tracks.lay([upTo(line, len), ...branches]);
    const last = spots[count - 1];
    facing = Math.atan2(last.dx, last.dz);
    end = state.finds[count - 1].at.clone();
    // the animal beside the cards, off their place, looking at her
    const cx = last.x + last.dx * CARDS_AHEAD, cz = last.z + last.dz * CARDS_AHEAD;
    animal = animalFigure(state.animal);
    const ax = cx + last.dz * ANIMAL_SIDE, az = cz - last.dx * ANIMAL_SIDE;
    animal.position.set(ax, groundY(ax, az), az);
    animal.rotation.y = Math.atan2(end.x - ax, end.z - az);
    scene.add(animal);
    spec = generateWhose(level, state.animal, rng);
    state.carded = carded;
  }

  /** The question of the ruler (the measures, from their second level): a step of the animal, in centimetres. */
  async function ask() {
    state.asking = true;
    const ml = levelFor(g.save, 'measure');
    const q = measureOf('cm', Math.min(3, Math.max(2, ml)), createRng(`step:${seed}`));
    q.body.thing = '🐾';
    // Burmylo asks for the ruler before the question (once a question: a second asking after a pause says it again)
    const hooks = wordsFirst(g, g.hooksFor('🦡'), 'burmylo_tracks_ruler', '🦡', () => state.asking);
    const res = await g.task(() => showTask(q, hooks));
    if (!res.solved) return;               // closed: the question waits, Burmylo asks it again
    recordTask(g.save, 'measure', res.wrong, res.helped === true, answerOf(res));
    state.asking = false;
    done();
  }

  function done() {
    state.active = false;
    forget(g.ws, TRACKS_STEP);
    g.speech.caption(null);
    sfx('fanfare');
    g.persist();
    finished();
  }

  function play() {
    if (!spec) return;
    armed = false; playing = true;
    g.speech.caption(null);
    const hooks = ownHints(g.hooksFor('🦡'), TRACKS_HINTS);
    const at = { x: end.x + Math.sin(facing) * CARDS_AHEAD, z: end.z + Math.cos(facing) * CARDS_AHEAD, y: 0, facing };
    at.y = groundY(at.x, at.z);
    const show = showWhoseInWorld(scene, spec, at, hooks, { reach: g.touch ? 70 : 46, scope, prompt: () => { void g.speech.line('burmylo_tracks_pick', 'task', 0, '🦡'); } });
    void g.task(() => player.play(show)).then(async (res) => {
      playing = false;
      if (!res.solved) { if (state.active) bubble(); return; }
      recordTask(g.save, 'classify', res.wrong, res.helped === true);
      state.carded = true; store();
      await wordsAfter(g, 'burmylo_tracks_ok', '🦡');
      if (levelFor(g.save, 'measure') >= 2) void ask(); else done();
    });
  }

  return {
    skill: 'classify',     // the cards are a task of «Класифікація»; the ruler's question goes to the measures; the search to none
    endsInWorld: true,     // the cards at the trail's end are a task played in the world
    state,
    start(n, finish) {
      owner = n; finished = () => finish(); armed = true;
      const k = kept();
      if (k.length >= 2) lay(k[0], k[1], k[2] ?? 0, k[3] === 1, n.pos);
      else lay(Math.floor(g.rng() * 1e6), levelFor(g.save, 'classify'), 0, false, n.pos);
      const fresh = k.length < 2;
      state.active = true; state.asking = false;
      store();
      // a new trail: Burmylo sends her along it, then the bubble of the way
      if (fresh) void g.speech.line('burmylo_tracks_start', 'story', 0, '🦡').then(() => { if (state.active && !state.asking) bubble(); });
      else bubble();
      // answered before leaving: the ruler's question is all that is left
      if (state.carded) void ask();
    },
    active: () => state.active,
    owner: () => (state.active ? owner?.def.id ?? null : null),
    reask: async () => { if (state.asking) await ask(); else bubble(); },
    update(dt, time, canMove) {
      if (!state.active || playing || state.asking) return;
      if (!g.busy && g.speech.shown?.key !== WAY) bubble();
      const hp = hero.root.position;
      for (let i = 0; i < state.finds.length; i++) {
        const f = state.finds[i], m = findMeshes[i];
        if (f.taken) { if (m.visible) { m.position.y += dt * 2; m.rotation.y += dt * 6; if (m.position.y > f.at.y + 1) m.visible = false; } continue; }
        m.rotation.y = time * 1.2;
        // the finds in their order: the next one only (the trail leads to it)
        if (i !== taken()) continue;
        if (canMove && Math.hypot(hp.x - f.at.x, hp.z - f.at.z) < FIND_R) {
          f.taken = true; store();
          sfx('chime'); g.sparks.burst(f.at.clone().setY(f.at.y + 0.3), FUR[state.animal], 20, 3);
          bubble();
        }
      }
      if (taken() < state.finds.length || state.carded) return;
      const d = Math.hypot(hp.x - end.x, hp.z - end.z);
      if (d > AGAIN_R) armed = true;
      if (canMove && armed && d < OPEN_R) play();
    },
    goal: () => {
      if (!state.active || playing || state.asking) return null;
      return state.finds.find((f) => !f.taken)?.at ?? (state.carded ? null : end);
    },
    cheat() {
      if (!state.active || playing || state.asking) return false;
      const f = state.finds.find((x) => !x.taken);
      if (f) { hero.root.position.set(f.at.x, groundY(f.at.x, f.at.z), f.at.z); return true; }
      if (state.carded) return false;
      if (!armed) {
        // closed before: she walks off first, out of AGAIN_R, and the next move brings her back
        const away = new THREE.Vector3(-Math.sin(facing), 0, -Math.cos(facing)).multiplyScalar(AGAIN_R + 1.5).add(end);
        hero.root.position.set(away.x, groundY(away.x, away.z), away.z);
        armed = true;
        return true;
      }
      hero.root.position.set(end.x, groundY(end.x, end.z), end.z);
      return true;
    },
    dispose() { clear(); tracks.dispose(); furGeo.dispose(); furMat.dispose(); },
  };
}
