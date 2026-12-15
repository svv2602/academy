/**
 * The queen and the suspiciously important stump in the world (the places and the days: ./crown.ts). Once the queen's
 * chain is done, a stump and three bushes stand by her on her hill. As she comes near the queen, the queen asks for a
 * game of hide-and-seek and complains of the bows (`queen_hide_ask`), then gives her the crown (`queen_crown_give`): it
 * is in her hands, before her. Two buttons, both seen at once: by the stump «👑 На пеньок» - the crown on the stump, and
 * the fox runs in from down the hill and greets the stump most properly (`fox_stump_bow`); by the deer «👑 Підстав роги»
 * - the crown on his antlers (`deer_crown`), he walks a ring round his meadow, the fox after him bowing (`fox_deer_bow`),
 * then «antlers are no shelf» (`deer_crown_off`) and the crown is on the stump all the same. Walked too far with it, the
 * crown goes back to the queen. Then, as she comes to the queen's place, the queen counts (`queen_count`) and hides
 * behind a bush; come near it - her own giggle gives her away (`queen_giggle`), «the best hide-and-seek in three hundred
 * years» (`queen_won`; the mark `crown: <way>:played`), and she is home again. Since then, on the first visit of a later
 * day, the crown lies on the stump and she is hidden behind another bush; the cat tells of it (`fairy_crown_stump`), the
 * giggle gives her away again. No timer, no score, no stars, nothing wrong.
 *
 * Our own figures (src/core/style.ts colours baked into the vertices), no shadow, drawn only near: the stump with the
 * three bushes one mesh, the crown one mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx, speaking } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { carry } from '../../game/hero-acts';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot as ActionSpot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { t, type SpokenKey } from '../../ui/strings';
import { crownGeometry } from '../../game/regalia';
import { dueHere, seenNothing } from '../../game/next-coming';
import {
  BUSHES, bushFor, CARRY_MAX, CROWN_MARK, COUNT_R, DEER_RING, FOUND_R, FOX_IN, HORNS_AT, HORNS_R, STUMP, STUMP_R, behind, dayAfter, hidesToday, readState, valueOf,
  type Spot, type State, type Way,
} from './crown';

const EMOJI = { queen: '👑', fox: '🦊', deer: '🦌' } as const;
/** m: the stump, the bushes and the crown on the stump are drawn within this of her. */
export const SMALL_R = 22;
/** m: the queen asks as she comes this near; the cat tells of the crown on the stump this near it. */
const ASK_R = 6, TELL_R = 12;
/**
 * m: her chain done while she stood by the queen (its last task is the queen's), the ask waits till she has gone this
 * far and come back - the customer's word of 2026-12-15 («наверное прятки должны быть на следующем подходе?»).
 */
export const ASK_AWAY = ASK_R + 2;
/** m/s: the fox's run, the deer's walk; s of game time: the crown's flight to the stump. */
const RUN = 5, WALK = 2, FLY_S = 1.6;
const C = { bark: '#7a5236', ring: '#d9b27c', moss: '#6aa84f', bush: '#3f8f45', bush2: '#57a858', gold: '#ffd24a', gem: '#e0508a' };

function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts, false)!; g.computeBoundingSphere(); return g; };
const material = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });

/** The stump and the three bushes at their places (world metres; the ground's height at each). */
function placeGeometry(groundY: (x: number, z: number) => number) {
  const y = groundY(STUMP.x, STUMP.z);
  const parts = [
    paint(new THREE.CylinderGeometry(0.45, 0.55, 0.55, 9).translate(STUMP.x, y + 0.27, STUMP.z), C.bark),
    paint(new THREE.CylinderGeometry(0.44, 0.44, 0.02, 9).translate(STUMP.x, y + 0.56, STUMP.z), C.ring),
    paint(new THREE.SphereGeometry(0.16, 6, 4).scale(1.4, 0.5, 1).translate(STUMP.x + 0.35, y + 0.1, STUMP.z + 0.3), C.moss),
  ];
  BUSHES.forEach((b, i) => {
    const by = groundY(b.x, b.z);
    parts.push(paint(new THREE.IcosahedronGeometry(0.95, 1).scale(1.2, 0.85, 1).translate(b.x, by + 0.75, b.z), C.bush));
    parts.push(paint(new THREE.IcosahedronGeometry(0.7, 1).translate(b.x + (i % 2 ? 0.7 : -0.7), by + 0.6, b.z + 0.4), C.bush2));
    parts.push(paint(new THREE.IcosahedronGeometry(0.65, 1).translate(b.x - 0.3, by + 1.25, b.z - 0.3), C.bush2));
  });
  return merge(parts);
}

/**
 * The walkthrough's lever (?debug only): held, the scene neither speaks nor gives the crown nor offers its buttons nor
 * hides the queen (the stump and the bushes still show). Under ?debug it is held from the start, so the pieces whose save
 * has the queen's chain done talk to her at her home; the block «crown» lets it go. Never held in the game.
 */
export const crownHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'), pretend: false };

export interface CrownHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly queen: Npc;
  readonly fox: Npc;
  readonly deer: Npc;
  /** The queen's chain is done. */
  readonly chainDone: () => boolean;
  /** The fox is at her home and free (not in her hiding place's game). */
  readonly foxFree: () => boolean;
  /** The deer is free (not in his star search). */
  readonly deerFree: () => boolean;
  /** Her own crown on her head (true) or away in the game - in the heroine's hands, on the antlers, on the stump. */
  readonly wearCrown?: (on: boolean) => void;
}

type Phase = 'idle' | 'ask' | 'carry' | 'fox' | 'deer' | 'fly' | 'ready' | 'hidden' | 'found' | 'done';

export function createCrown(host: CrownHost, scope: WorldScope) {
  const { g, ws, queen, fox, deer } = host;
  /** Her chain done - or the walkthrough's pretence (`pretend`: the save of the piece fairy-ep2 has only the first two chains done). */
  const chainDone = () => crownHold.pretend || host.chainDone();
  const placeMesh = new THREE.Mesh(placeGeometry(g.groundY), material());
  const crown = new THREE.Mesh(crownGeometry(), material({ emissive: '#ffb300', emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.3 }));
  for (const m of [placeMesh, crown]) { m.castShadow = false; m.visible = false; g.scene.add(m); }
  placeMesh.name = 'crown-place'; crown.name = 'crown';
  let blocked = false;
  let gone = false;
  scope.own(() => {
    gone = true;
    carry('crown', false);
    for (const m of [placeMesh, crown]) { g.scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });

  let st: State | null = readState(markOf(ws, CROWN_MARK));
  // `armed`: the ask may come - off when her chain ends by the queen (../../game/next-coming.ts), on again once she is ASK_AWAY from her
  let armed = true;
  const seen = seenNothing();
  let phase: Phase = 'idle', askedThisVisit = false, toldThisVisit = false, held = false, way: Way | null = null, k = 0, bush = 0, first = !st;
  const said: string[] = [];
  const say = (key: SpokenKey, who: keyof typeof EMOJI | null = 'queen') => { said.push(key); return g.speech.line(key, 'story', 0, who ? EMOJI[who] : undefined); };
  /** Days the walkthrough's lever lives ahead of the clock (0 in the game): a game's bush and day are of that same day. */
  let ahead = 0;
  const today = () => dayAfter(dayKey(new Date()), ahead);
  const homeOf = (n: Npc) => ({ x: n.def.x, z: n.def.z });
  const place = (n: Npc, x: number, z: number) => { n.actor.root.position.set(x, g.groundY(x, z), z); n.pos.copy(n.actor.root.position); };
  const turn = (n: Npc, h: number) => { n.actor.heading = h; n.actor.root.rotation.y = h; };
  const clip = (n: Npc, on: boolean) => { const c = on ? (n.actor.has('Run') ? 'Run' : n.actor.has('Walk') ? 'Walk' : 'Idle') : 'Idle'; if (n.actor.has(c)) n.actor.play(c); };
  const puff = (p: Spot) => { if (!gone) g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + 0.6, p.z), '#ffe7a8', 24, 1.6); };
  /** `n` toward `to` at `speed`; true once there. */
  const goTo = (n: Npc, to: Spot, speed: number, dt: number) => {
    const at = n.actor.root.position, dx = to.x - at.x, dz = to.z - at.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return true;
    const s = Math.min(d, speed * dt);
    place(n, at.x + (dx / d) * s, at.z + (dz / d) * s); turn(n, Math.atan2(dx, dz));
    return false;
  };
  const hold = (focus: THREE.Vector3) => { held = true; g.busy = true; g.auto = null; g.cam.focus = focus; };
  const release = () => { if (held && !gone) { held = false; g.busy = false; g.cam.focus = null; } };
  const stumpTop = () => new THREE.Vector3(STUMP.x, g.groundY(STUMP.x, STUMP.z) + 0.57, STUMP.z);
  const hide = (i: number) => { bush = i; puff(homeOf(queen)); const b = behind(i); place(queen, b.x, b.z); turn(queen, Math.atan2(b.x - BUSHES[i].x, b.z - BUSHES[i].z) + Math.PI); puff(b); phase = 'hidden'; };
  const home = () => { const h = homeOf(queen); puff(queen.pos); place(queen, h.x, h.z); turn(queen, queen.def.heading); puff(h); };
  /** The visit's step: a later day than the last game - the crown on the stump and the queen hidden at once. */
  const check = () => {
    if (!crownHold.held && chainDone() && hidesToday(st, today()) && (phase === 'idle' || phase === 'done')) { hide(bushFor(st, today())); toldThisVisit = false; }
  };
  check();

  const giveSoon = () => { phase = 'carry'; sfx('pop'); };
  const stumpSpot: ActionSpot = { pos: new THREE.Vector3(STUMP.x, g.groundY(STUMP.x, STUMP.z), STUMP.z), r: STUMP_R, label: 'crown_stump', on: () => phase === 'carry' && !g.busy, run: () => {
    way = 'stump'; phase = 'fox'; sfx('chime');
    crown.position.copy(stumpTop()); crown.rotation.set(0, 0, 0);
    if (host.foxFree()) { place(fox, FOX_IN.x, FOX_IN.z); clip(fox, true); hold(stumpTop().clone()); k = 0; }
    else phase = 'ready';
  } };
  const hornsSpot: ActionSpot = { pos: new THREE.Vector3(HORNS_AT.x, g.groundY(HORNS_AT.x, HORNS_AT.z), HORNS_AT.z), r: HORNS_R, label: 'crown_horns', on: () => phase === 'carry' && !g.busy && host.deerFree(), run: () => {
    way = 'horns'; phase = 'deer'; k = 0; sfx('chime');
    hold(deer.pos.clone().setY(deer.pos.y + 1.2));
    if (host.foxFree()) { const h = homeOf(deer); place(fox, h.x - DEER_RING - 6, h.z); clip(fox, true); }
    void say('deer_crown', 'deer');
  } };

  const head = deer.actor.model.getObjectByName('Head');
  const from = new THREE.Vector3();
  const onAntlers = (out: THREE.Vector3) => (head ? head.getWorldPosition(out).setY(out.y + 0.12) : out.copy(deer.actor.root.position).setY(deer.actor.root.position.y + 2.1));
  let foxBowed = false, deerOff = false;

  return {
    spots: [stumpSpot, hornsSpot],
    /** The scene moves `id` (its talk is off, the world does not turn it to her). */
    moves: (id: string) => (id === 'queen' && (phase === 'hidden' || phase === 'found'))
      || (id === 'fox' && (phase === 'fox' || phase === 'deer' || phase === 'fly')) || (id === 'deer' && (phase === 'deer' || phase === 'fly')),
    update(dt: number, time: number) {
      if (gone) return;
      carry('crown', phase === 'carry');   // the thing in her hands: she holds it out as she walks (the carrying clips)
      const done = chainDone(), hp = g.hero.root.position;
      const near = (a: Spot, r: number) => Math.hypot(hp.x - a.x, hp.z - a.z) < r;
      const free = !crownHold.held && !g.busy && !speaking();
      if (!blocked && done) { blocked = true; g.ground.block(STUMP.x, STUMP.z, 0.5); for (const b of BUSHES) g.ground.block(b.x, b.z, 0.9); }
      placeMesh.visible = done && near(STUMP, SMALL_R);
      // the chain ended by the queen: not at once, at her next coming (`armed`); a chain done before the visit asks as she comes
      if (dueHere(seen, done, near(homeOf(queen), ASK_AWAY))) armed = false;
      if (!armed && !near(homeOf(queen), ASK_AWAY)) armed = true;
      // the ask, once a visit, as she comes near the queen; the crown into her hands once both are said
      if (free && done && armed && !st && phase === 'idle' && near(homeOf(queen), ASK_R)) {
        if (!askedThisVisit) {
          askedThisVisit = true; phase = 'ask';
          void say('queen_hide_ask').then(() => (gone ? undefined : say('queen_crown_give'))).then(() => { if (!gone && phase === 'ask') giveSoon(); });
        } else giveSoon();
      }
      if (phase === 'carry') {
        if (!near(homeOf(queen), CARRY_MAX)) { phase = 'idle'; sfx('pop'); }
        crown.position.set(hp.x + Math.sin(g.hero.heading) * 0.42, hp.y + 0.9, hp.z + Math.cos(g.hero.heading) * 0.42);
        crown.rotation.y = g.hero.heading;
      }
      // the stump: the fox runs in and greets it; then home down the hill
      if (phase === 'fox') {
        const stand = { x: STUMP.x, z: STUMP.z + 1.4 };
        if (!foxBowed) {
          if (goTo(fox, stand, RUN, dt)) {
            foxBowed = true; clip(fox, false); turn(fox, Math.PI);
            void say('fox_stump_bow', 'fox').then(() => { if (!gone) { k = 1; clip(fox, true); } });
          }
        } else if (k === 1 && goTo(fox, FOX_IN, RUN, dt)) {
          const h = homeOf(fox); place(fox, h.x, h.z); turn(fox, fox.def.heading); clip(fox, false);
          release(); phase = 'ready'; foxBowed = false;
        }
      }
      // the deer: a ring round his meadow with the crown on his antlers, the fox after him; then the crown flies to the stump
      if (phase === 'deer') {
        const h = homeOf(deer);
        if (!deerOff) {
          k = Math.min(1, k + dt * WALK / (2 * Math.PI * DEER_RING));
          const a = k * Math.PI * 2, x = h.x - Math.cos(a) * DEER_RING, z = h.z + Math.sin(a) * DEER_RING;
          if (k < 1) { place(deer, x, z); turn(deer, a); if (deer.actor.has('Walk')) clip(deer, true); }
          g.cam.focus?.copy(deer.pos).setY(deer.pos.y + 1.2);
          if (host.foxFree()) {
            const b = k * Math.PI * 2 - 0.9, fx = h.x - Math.cos(b) * DEER_RING, fz = h.z + Math.sin(b) * DEER_RING;
            place(fox, fx, fz); turn(fox, Math.atan2(deer.pos.x - fx, deer.pos.z - fz));
            if (!foxBowed && k > 0.15 && !speaking()) { foxBowed = true; void say('fox_deer_bow', 'fox'); }
          }
          if (k >= 1 && !speaking()) {
            deerOff = true; clip(deer, false); place(deer, h.x, h.z); turn(deer, deer.def.heading);
            void say('deer_crown_off', 'deer').then(() => { if (!gone) { phase = 'fly'; k = 0; from.copy(crown.position); } });
          }
        }
        onAntlers(crown.position);
      }
      if (phase === 'fly') {
        k = Math.min(1, k + dt / FLY_S);
        const to = stumpTop();
        crown.position.lerpVectors(from, to, k); crown.position.y += Math.sin(k * Math.PI) * 6;
        crown.rotation.y += dt * 8;
        g.cam.focus?.copy(crown.position);
        if (k >= 1) {
          crown.rotation.set(0, 0, 0); g.sparks.burst(to.clone(), '#ffd24a', 18, 1);
          if (host.foxFree()) { const fh = homeOf(fox); place(fox, fh.x, fh.z); turn(fox, fox.def.heading); clip(fox, false); }
          foxBowed = false; deerOff = false; release(); phase = 'ready';
        }
      }
      // the game: she comes to the queen's place - the count, and the queen behind the first bush
      if (phase === 'ready' && free && near(homeOf(queen), COUNT_R)) {
        phase = 'found'; // no second count while it is said
        void say('queen_count').then(() => { if (!gone) hide(bushFor(st, today())); });
      }
      if (phase === 'hidden' && !crownHold.held) {
        if (free && !toldThisVisit && !first && near(STUMP, TELL_R)) { toldThisVisit = true; void say('fairy_crown_stump', null); }
        if (!g.busy && near(BUSHES[bush], FOUND_R + 0.9)) {
          phase = 'found';
          const b = behind(bush);
          queen.actor.root.position.set(b.x, g.groundY(b.x, b.z), b.z);
          turn(queen, Math.atan2(hp.x - b.x, hp.z - b.z));
          g.sparks.burst(new THREE.Vector3(b.x, g.groundY(b.x, b.z) + 1.6, b.z), '#ffd6f2', 20, 1.2);
          void say('queen_giggle').then(() => (gone ? undefined : first ? say('queen_won') : undefined)).then(() => {
            if (gone) return;
            const v0 = valueOf(way ?? st?.way ?? 'stump'), d = today();
            if (!setMark(ws, CROWN_MARK, v0, d)) ws.marks = { ...ws.marks, [CROWN_MARK]: { v: v0, day: d } };
            g.persist(); st = readState(markOf(ws, CROWN_MARK)); first = false;
            home(); phase = 'done';
          });
        }
      }
      // the crown: in her hands, on the antlers, flying, or on the stump since it was put there
      crown.visible = phase === 'carry' || phase === 'deer' || phase === 'fly' || ((phase === 'fox' || phase === 'ready' || phase === 'hidden' || phase === 'found' || (phase === 'done' && !!st) || (phase === 'idle' && !!st)) && near(STUMP, SMALL_R));
      if (crown.visible && phase !== 'carry' && phase !== 'deer' && phase !== 'fly') { crown.position.copy(stumpTop()); crown.rotation.y = time * 0.2; }
      // one crown: on her head only while it is not out in the game (near the stump or far from it)
      host.wearCrown?.(!(['carry', 'fox', 'deer', 'fly', 'ready', 'hidden', 'found'].includes(phase) || ((phase === 'done' || phase === 'idle') && !!st)));
    },
    /** For the walkthrough (?debug, `__game.crown`). */
    debug: {
      state: () => ({ done: chainDone(), phase, way, mark: markOf(ws, CROWN_MARK)?.v ?? null, day: markOf(ws, CROWN_MARK)?.day ?? null, bush, armed, said: [...said], busy: g.busy, held: crownHold.held,
        crown: crown.visible, place: placeMesh.visible, queen: { x: +queen.pos.x.toFixed(2), z: +queen.pos.z.toFixed(2) }, fox: { x: +fox.pos.x.toFixed(2), z: +fox.pos.z.toFixed(2) }, deer: { x: +deer.pos.x.toFixed(2), z: +deer.pos.z.toFixed(2) } }),
      /** A day later for the scene (it lives a day ahead of the clock), and the visit's step taken now (the queen hidden again). */
      nextDay: () => { ahead++; check(); },
      hold: () => { crownHold.held = true; },
      release: () => { crownHold.held = false; },
      /** The block «crown» plays it on a save where the queen's chain is not done: as if it were (false - as it is). */
      pretend: (on: boolean) => { crownHold.pretend = on; },
      /** The game as never played: no mark, the queen home, the crown hers (the block «crown» plays the second way so). */
      reset: () => { ahead = 0; const m = { ...ws.marks }; delete m[CROWN_MARK]; ws.marks = m; g.persist(); st = null; first = true; way = null; askedThisVisit = false; if (phase === 'hidden' || phase === 'found') home(); phase = 'idle'; },
      labels: () => ({ stump: t('crown_stump'), horns: t('crown_horns') }),
      places: () => ({ stump: { ...STUMP }, bushes: BUSHES.map((b, i) => ({ ...b, behind: behind(i) })), horns: { ...HORNS_AT }, queen: homeOf(queen), deer: homeOf(deer) }),
    },
  };
}
export type CrownPlay = ReturnType<typeof createCrown>;
