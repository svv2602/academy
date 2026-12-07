/**
 * Gromykhalo's first flight in the world (the course and the places: ./flight.ts). Once his chain is done, a little
 * cloud hangs on his way to the edge, and under it the action button «☁️ Допоможи Громихалу» (out of the reach of his
 * talk: his replays stay his): his ask (`gromykhalo_fly_ask`), and three little clouds float up off the
 * edge of his island. A tap on one - any is right - brings it to the edge, the others melt (`gromykhalo_fly_pick`); a
 * trail of sparkles leads to the edge, and he goes there as she does. Both at the edge - his fear (`gromykhalo_fly_edge`)
 * and the action button «💪 Ти зможеш!»: his «раз, два, три» (`gromykhalo_fly_go`), and he flies to the cloud by
 * himself, the controls held and the camera on him; on it - his cheer (`gromykhalo_fly_done`), the world's mark
 * `flight: flown` (src/game/marks.ts), and the cloud brings him back to the edge, where he lives from now on
 * (./flight.ts FLOWN_HOME; ./index.ts puts him there on later visits). Walked off the island before the flight - the
 * scene waits from the start at the next visit to him. No timer, no score, no stars, no skill, nothing to get wrong.
 *
 * Drawn only on his island: the three clouds, one mesh each (they fade apart), and the little one over the button.
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { t } from '../../ui/strings';
import { ISLANDS } from './layout';
import {
  AT_EDGE, BACK_S, CLOUDS, CLOUD_Y, EDGE, EDGE_DRAGON, FLIGHT_S, FLOWN_HEADING, FLOWN_HOME, GLIDE_S, HELP_AT, HELP_R, LANDING, WALK_SPEED, arcAt, givenUp, pickCloud,
  type Phase,
} from './flight';

/** The world's mark (src/game/marks.ts) and its value. */
export const FLIGHT_MARK = 'flight';
export const FLIGHT_FLOWN = 'flown';
/** px: how near a tap picks a cloud (a finger, a mouse). */
const REACH = { touch: 70, mouse: 50 } as const;
/** m: the reach of the action button at the edge (the one on his way: ./flight.ts HELP_R). */
export const CHEER_R = 2.6;
const EMOJI = '🐉';

/** Whether he has flown (his place by the edge, his word of a meeting again). */
export const flown = (ws: Partial<WorldState>) => markOf(ws, FLIGHT_MARK)?.v === FLIGHT_FLOWN;

export interface FlightHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** Gromykhalo as the world drew him (his actor and point). */
  readonly npc: Npc;
  /** His chain is done. */
  readonly chainDone: () => boolean;
  /** He has flown and stands at his new place (the world gives him his new word of a meeting again). */
  readonly done: () => void;
}

/** A little cloud: a few puffs, its own material (it fades on its own). */
function cloudMesh(i: number): THREE.Mesh {
  const puffs = [[0, 0, 0, 0.9], [0.8, 0.1, 0.2, 0.7], [-0.75, 0.05, -0.1, 0.65], [0.1, 0.45, -0.3, 0.6]] as const;
  const parts = puffs.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z));
  const merged = new THREE.BufferGeometry();
  const pos: number[] = [];
  for (const p of parts) { const a = (p.index ? p.toNonIndexed() : p).getAttribute('position'); for (let k = 0; k < a.count; k++) pos.push(a.getX(k), a.getY(k), a.getZ(k)); }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.computeVertexNormals();
  const m = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1c9', emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 1 }));
  m.name = `flight-cloud-${i}`;
  return m;
}

export function createFlightPlay(host: FlightHost, scope: WorldScope) {
  const { g, ws, npc } = host;
  const top = ISLANDS.dragon.top, actor = npc.actor;
  const clouds = CLOUDS.map((_, i) => cloudMesh(i));
  for (const c of clouds) { c.visible = false; g.scene.add(c); }
  // the little cloud over the action button on his way to the edge, while the flight is due: what calls her there
  const beacon = cloudMesh(3);
  beacon.scale.setScalar(0.45); beacon.visible = false;
  g.scene.add(beacon);
  let gone = false;
  scope.own(() => {
    gone = true;
    for (const c of [...clouds, beacon]) { g.scene.remove(c); c.geometry.dispose(); (c.material as THREE.Material).dispose(); }
  });
  const home = { x: npc.pos.x, z: npc.pos.z };
  let phase: Phase = 'idle', picked = -1, k = 0, said: string[] = [], walking = false, held = false;
  const at = new THREE.Vector3();
  const place = (x: number, z: number, y = 0) => { actor.root.position.set(x, g.groundY(x, z) + y, z); npc.pos.copy(actor.root.position); };
  const say = (key: Parameters<Game['speech']['line']>[0]) => { said.push(key); return g.speech.line(key, 'story', 0, EMOJI); };
  const due = () => host.chainDone() && !flown(ws);
  const reset = () => {
    phase = 'idle'; picked = -1; k = 0; walking = false;
    for (const c of clouds) c.visible = false;
    place(home.x, home.z);
    if (actor.has('Idle')) actor.play('Idle');
  };
  const ask = () => {
    if (gone || phase !== 'idle') return;
    phase = 'ask'; k = 0;
    CLOUDS.forEach((p, i) => { clouds[i].position.set(p.x, top + CLOUD_Y, p.z); clouds[i].visible = true; (clouds[i].material as THREE.MeshStandardMaterial).opacity = 1; });
    sfx('chime');
    void say('gromykhalo_fly_ask');
  };
  const pick = (i: number) => {
    if (phase !== 'ask') return;
    phase = 'pick'; picked = i; k = 0;
    sfx('pop');
    g.sparks.burst(clouds[i].position.clone(), '#fff3b0', 16, 1.4);
    void say('gromykhalo_fly_pick');
  };
  const fly = async () => {
    if (phase !== 'edge') return;
    phase = 'cheer';
    held = true; g.busy = true; g.auto = null;
    g.cam.focus = new THREE.Vector3((EDGE_DRAGON.x + LANDING.x) / 2, top + 1.6, (EDGE_DRAGON.z + LANDING.z) / 2);
    await say('gromykhalo_fly_go');
    if (gone) return;
    phase = 'flight'; k = 0;
    if (actor.has('Cheer')) actor.play('Cheer');
  };
  const land = async () => {
    phase = 'landed';
    sfx('chime');
    g.sparks.burst(new THREE.Vector3(LANDING.x, top + 1.5, LANDING.z), '#ffd95e', 30, 2.4);
    if (setMark(ws, FLIGHT_MARK, FLIGHT_FLOWN, dayKey(new Date()))) g.persist();
    await say('gromykhalo_fly_done');
    if (gone) return;
    phase = 'back'; k = 0;
  };
  const end = () => {
    phase = 'done';
    for (const c of clouds) c.visible = false;
    place(FLOWN_HOME.x, FLOWN_HOME.z);
    actor.heading = FLOWN_HEADING; actor.root.rotation.y = FLOWN_HEADING;
    g.ground.block(FLOWN_HOME.x, FLOWN_HOME.z, 1.6);
    if (actor.has('Idle')) actor.play('Idle');
    if (held) { held = false; g.busy = false; g.cam.focus = null; g.hero.play('Idle'); }
    host.done();
  };
  /** He goes toward `to` at his pace; true once there. A dragon of no walking clip: a glide with a little bob. */
  const goTo = (to: { x: number; z: number }, dt: number, time: number) => {
    const p = actor.root.position, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { place(to.x, to.z); return true; }
    const s = Math.min(d, WALK_SPEED * dt);
    place(p.x + (dx / d) * s, p.z + (dz / d) * s, Math.abs(Math.sin(time * 6)) * 0.12);
    actor.heading = Math.atan2(dx, dz); actor.root.rotation.y = actor.heading;
    return false;
  };

  const helpSpot: Spot = { pos: new THREE.Vector3(HELP_AT.x, g.groundY(HELP_AT.x, HELP_AT.z), HELP_AT.z), r: HELP_R, label: 'sky_flight_help', on: () => due() && phase === 'idle' && !g.busy, run: ask };
  const cheerSpot: Spot = { pos: new THREE.Vector3(EDGE.x, g.groundY(EDGE.x, EDGE.z), EDGE.z), r: CHEER_R, label: 'sky_flight_cheer', on: () => phase === 'edge' && !g.busy, run: () => { void fly(); } };

  return {
    spots: [helpSpot, cheerSpot],
    /** He is in the scene: the world leaves his turn and place to it. */
    on: () => phase !== 'idle' && phase !== 'done',
    /** A tap no task took: a cloud picked while he waits for her pick. */
    tap(screenDist: (p: THREE.Vector3) => number): boolean {
      if (phase !== 'ask' || g.busy) return false;
      const i = pickCloud(clouds.map((c) => screenDist(at.copy(c.position).setY(c.position.y + 0.2))), g.touch ? REACH.touch : REACH.mouse);
      if (i < 0) return false;
      pick(i);
      return true;
    },
    update(dt: number, time: number) {
      if (gone) return;
      const hp = g.hero.root.position;
      if (givenUp(phase, hp)) { reset(); return; }
      // the beacon over the button: on his island only, while the flight is due and not begun
      beacon.visible = due() && phase === 'idle' && Math.hypot(hp.x - ISLANDS.dragon.x, hp.z - ISLANDS.dragon.z) < ISLANDS.dragon.r + 30;
      if (beacon.visible) beacon.position.set(HELP_AT.x, top + 1.9 + Math.sin(time * 1.6) * 0.15, HELP_AT.z);
      for (const [i, c] of clouds.entries()) if (c.visible && phase !== 'back') c.position.y = top + CLOUD_Y + Math.sin(time * 1.3 + i) * 0.12;
      if (phase === 'pick') {
        // the picked one glides to the edge, the others melt
        k = Math.min(1, k + dt / GLIDE_S);
        const from = CLOUDS[picked];
        clouds[picked].position.x = from.x + (LANDING.x - from.x) * k; clouds[picked].position.z = from.z + (LANDING.z - from.z) * k;
        clouds.forEach((c, i) => { if (i !== picked) { const m = c.material as THREE.MeshStandardMaterial; m.opacity = 1 - k; c.visible = k < 1; } });
        // the trail of sparkles to the edge, now and then; he goes there as she does
        if (Math.floor(time * 2) !== Math.floor((time - dt) * 2)) g.sparks.burst(new THREE.Vector3(EDGE.x, top + 0.4, EDGE.z), '#fff3b0', 6, 0.8);
        if (Math.hypot(hp.x - EDGE.x, hp.z - EDGE.z) < AT_EDGE * 2.5) walking = true;
        const there = walking && goTo(EDGE_DRAGON, dt, time);
        if (there) { actor.face(Math.atan2(LANDING.x - EDGE_DRAGON.x, LANDING.z - EDGE_DRAGON.z), dt, 4); }
        if (k >= 1 && there && Math.hypot(hp.x - EDGE.x, hp.z - EDGE.z) < AT_EDGE) { phase = 'edge'; void say('gromykhalo_fly_edge'); }
      } else if (phase === 'flight') {
        k = Math.min(1, k + dt / FLIGHT_S);
        const p = arcAt(EDGE_DRAGON, LANDING, k);
        actor.root.position.set(p.x, top + CLOUD_Y + 0.5 * k + p.y, p.z); npc.pos.copy(actor.root.position);
        actor.heading = Math.atan2(LANDING.x - EDGE_DRAGON.x, LANDING.z - EDGE_DRAGON.z); actor.root.rotation.y = actor.heading;
        if (k >= 1) void land();
      } else if (phase === 'back') {
        // the cloud brings him back to the edge (half way to where he flew from), he steps off to his new place and it melts
        const c = clouds[picked], m = c.material as THREE.MeshStandardMaterial;
        if (k < 1) {
          k = Math.min(1, k + dt / BACK_S);
          c.position.set(LANDING.x + (EDGE_DRAGON.x - LANDING.x) * k * 0.5, top + CLOUD_Y, LANDING.z + (EDGE_DRAGON.z - LANDING.z) * k * 0.5);
          actor.root.position.set(c.position.x, top + CLOUD_Y + 0.5, c.position.z); npc.pos.copy(actor.root.position);
        } else {
          m.opacity = Math.max(0, m.opacity - dt / BACK_S);
          if (goTo(FLOWN_HOME, dt, time)) end();
        }
      }
    },
    /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`, kind "flight"). */
    debug: {
      state: () => ({
        due: due(), phase, picked, mark: markOf(ws, FLIGHT_MARK)?.v ?? null, said: [...said], busy: g.busy,
        dragon: { x: +actor.root.position.x.toFixed(2), y: +actor.root.position.y.toFixed(2), z: +actor.root.position.z.toFixed(2) },
        clouds: clouds.map((c) => ({ x: c.position.x, y: c.position.y + 0.2, z: c.position.z, shown: c.visible })), beacon: beacon.visible,
      }),
    },
    labels: { help: () => t('sky_flight_help'), cheer: () => t('sky_flight_cheer') },
  };
}
export type FlightPlay = ReturnType<typeof createFlightPlay>;

/**
 * The flight as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind
 * "flight" is told in tools/world-pass.mjs, step 4e).
 */
export function flightEpisode(play: FlightPlay) {
  return {
    id: FLIGHT_MARK,
    kind: 'flight',
    due: () => play.debug.state().due,
    meet: { ...HELP_AT },
    values: [FLIGHT_FLOWN],
    get helpLabel() { return play.labels.help(); },
    get cheerLabel() { return play.labels.cheer(); },
    lines: { ask: 'gromykhalo_fly_ask', pick: 'gromykhalo_fly_pick', edge: 'gromykhalo_fly_edge', go: 'gromykhalo_fly_go', done: 'gromykhalo_fly_done', again: 'gromykhalo_again_flown' },
    edge: { ...EDGE },
    home: { ...FLOWN_HOME },
    away: { x: ISLANDS.castle.x, z: ISLANDS.castle.z + 6 },
    state: () => play.debug.state(),
  };
}
