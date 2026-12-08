/**
 * Pantsyr's voyage at the captain's porthole in the world (the rule and the places: ./voyage.ts). Behind him, out of his
 * talk's reach, the action button «🪟 До ілюмінатора»: his wish (`pantsyr_trip_ask`); under the hold's fade she and he are
 * at its big porthole, the camera behind them looking through it; the cat (`sea_trip_pick`) and the card of the two
 * acts - a tap picks the first; a tap on the glass (it glows if none comes in GLOW_S s) is the sign: Iskorka swims in
 * as a far lighthouse, her light blinking (`iskorka_trip_light`, his `pantsyr_trip_light`), or Bulk with a trail of
 * bubbles (`bulk_trip_bubbles`, his `pantsyr_trip_bubbles`); the second act at the second knock. Then, unasked, Kleshnya
 * with seaweed on his head (`kleshnya_trip_monster`, his polite `pantsyr_trip_monster`); the seaweed is left hanging on
 * the porthole's ring. He steps back (`pantsyr_trip_turn`) and the three wave in the window together - the world's mark
 * `voyage: <the order>`; from then on his word of a meeting again may be of it (`pantsyr_trip_again`, ./index.ts).
 * Left the porthole or the hold before the end, ✕ on the card - it starts over.
 *
 * The friends are their own models, taken from home for the scene and sent back after it (as Iskorka's lead, PLAY-58);
 * he stays in the hold until she goes out. Drawn: the seaweed (one mesh, in the hold only) and in the scene the bubbles
 * behind Bulk (one instanced mesh).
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
import { chooseOne, withdrawCard } from '../../ui/choice-card';
import { t, type SpokenKey } from '../../ui/strings';
import { buildBubbles } from './bubbles';
import type { SeaHold } from './hold';
import { HOLD } from './layout';
import { Paint, paintMaterial } from './paint';
import {
  ACTS, ASIDE, CAT_SEAT, FROM_X, GLOW_S, HIS_SEAT, INVITE_R, OUT, PORTHOLE, SEAT, SWIM_S, TO_X, VIEW_DIST, VIEW_PITCH, VOYAGE_MARK, WAVE_S,
  givenUp, inviteAt, voyageDue, voyageOf, voyageValue, type Act, type Phase,
} from './voyage';

/** The lines of the scene, in its order. */
export const VOYAGE_LINES = {
  ask: 'pantsyr_trip_ask', pick: 'sea_trip_pick', light: 'iskorka_trip_light', lightSeen: 'pantsyr_trip_light', bubbles: 'bulk_trip_bubbles',
  bubblesSeen: 'pantsyr_trip_bubbles', monster: 'kleshnya_trip_monster', monsterSeen: 'pantsyr_trip_monster', turn: 'pantsyr_trip_turn', again: 'pantsyr_trip_again',
} as const satisfies Record<string, SpokenKey>;
const WHO = { pantsyr: '🐢', iskorka: '🐟', bulk: '🐉', kleshnya: '🦀' } as const;
/** px: how near the porthole's middle a tap knocks (it is large on the screen). */
const REACH = { touch: 110, mouse: 90 } as const;
/** The card of the two acts (the shared card of a choice). */
const CARD = { id: 'voyageCard', who: '🐢', cls: 'voyage-card', closeId: 'voyageClose' } as const;
const ICON: Record<Act, string> = { light: '🗼', bubbles: '🫧' };

/** The seaweed on the crab's head, then on the porthole's ring: a tuft with strands hanging round it (one painted mesh). */
function weedGeometry(): THREE.BufferGeometry {
  const p = new Paint(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0), one = new THREE.Vector3(1, 1, 1);
  // a flat tuft on top, and thin strands hanging from round its edge: out a little, then down, each a little curled
  p.add(new THREE.SphereGeometry(0.12, 8, 5).scale(1, 0.35, 1), '#2f7a4c', 0.1);
  const strands = [[0.4, 0.2], [1.3, 0.26], [2.2, 0.18], [3.3, 0.24], [4.3, 0.2], [5.3, 0.27]] as const;
  strands.forEach(([a, l], i) => {
    const r = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    let at = r.clone().multiplyScalar(0.1);
    for (const [len, out] of [[0.12, 0.6], [l, 0.12 * (i % 2 ? 1 : -1)]] as const) {
      const d = r.clone().multiplyScalar(Math.sin(out)).setY(-Math.cos(out)).normalize();
      q.setFromUnitVectors(down, d);
      const mid = at.clone().addScaledVector(d, len / 2);
      p.add(new THREE.BoxGeometry(0.04, len, 0.012), i % 2 ? '#5cb874' : '#3f9a5c', 0.15, m.compose(mid, q, one), true);
      at = at.clone().addScaledVector(d, len);
    }
  });
  return p.geometry();
}

export interface VoyageHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly hold: SeaHold;
  /** The four as the world drew them. */
  readonly pantsyr: Npc; readonly iskorka: Npc; readonly bulk: Npc; readonly kleshnya: Npc;
  /** m over each one's root to the middle of its body (its model's lift and height): it is set in the window by it. */
  readonly middle: Record<'iskorka' | 'bulk' | 'kleshnya', number>;
  readonly chainDone: () => boolean;
  readonly holdOpen: () => boolean;
  /** Calls home those another episode has taken away (Iskorka's lead, Bulk's call). */
  readonly recall: () => void;
  /** The voyage is played (the world gives him his new word of a meeting again). */
  readonly done: () => void;
}

interface Swim { n: Npc; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; end: () => void }

export function createVoyagePlay(host: VoyageHost, scope: WorldScope) {
  const { g, ws, hold, pantsyr, iskorka, bulk, kleshnya } = host;
  const marks = (k: string) => markOf(ws, k);
  const due = () => voyageDue(host.chainDone(), host.holdOpen(), marks);
  const glass = new THREE.Vector3(PORTHOLE.x, HOLD.y + PORTHOLE.y, PORTHOLE.z);
  // the seaweed: on the ring once the voyage is played (seen in the hold only, as the room)
  const weed = new THREE.Mesh(weedGeometry(), paintMaterial());
  weed.name = 'voyage-weed'; weed.castShadow = false;
  const onRing = () => { weed.removeFromParent(); weed.position.set(glass.x + 0.5, glass.y + 0.5, glass.z + 0.14); weed.rotation.set(0, 0, 0); weed.scale.setScalar(0.85); g.scene.add(weed); };
  onRing();
  // the bubbles behind Bulk: a column of the sea's bubbles whose source goes with him
  const trailAt = new THREE.Vector3();
  const trail = buildBubbles(g.scene, [trailAt]);
  trail.share(1); trail.mesh.visible = false;
  // Iskorka's light (her model's material of that name): it blinks as a lighthouse
  const lights: THREE.MeshStandardMaterial[] = [];
  iskorka.actor.model.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if ((o as THREE.Mesh).isMesh && m?.name === 'light' && !lights.includes(m)) lights.push(m); });
  const lightWas = lights.map((m) => m.emissiveIntensity);
  let gone = false;
  scope.own(() => {
    gone = true; withdrawCard(CARD.id);
    weed.removeFromParent(); weed.geometry.dispose();
    trail.mesh.removeFromParent(); trail.mesh.geometry.dispose(); (trail.mesh.material as THREE.Material).dispose();
  });

  let phase: Phase = 'idle', order: Act[] = [], next = 0, glow = 0, wave = 0, time = 0, said: string[] = [], run = 0;
  /** Who of them the scene holds away from home now. */
  const held = new Set<Npc>();
  let swims: Swim[] = [];
  let blinking = false, ourCam = false;
  const say = (key: SpokenKey, who?: string) => { said.push(key); return g.speech.line(key, 'story', 0, who); };
  const place = (n: Npc, x: number, y: number, z: number, heading: number) => {
    held.add(n);
    n.actor.root.position.set(x, y, z); n.actor.heading = heading; n.actor.root.rotation.y = heading;
  };
  const home = (n: Npc) => {
    held.delete(n);
    n.actor.root.position.copy(n.pos); n.actor.heading = n.def.heading; n.actor.root.rotation.y = n.def.heading;
  };
  /** Where one of the friends floats beyond the glass, `x` off its middle, its body's middle at the porthole's. */
  const beyond = (who: 'iskorka' | 'bulk' | 'kleshnya', x: number, dy = 0) => new THREE.Vector3(glass.x + x, glass.y - host.middle[who] + dy, glass.z - OUT);
  /** Swims `n` to `to` in `dur` s of game time, facing the way; resolves there, turned to the room. */
  const swim = (n: Npc, to: THREE.Vector3, dur = SWIM_S) => new Promise<void>((end) => {
    swims = swims.filter((s) => s.n !== n);
    swims.push({ n, from: n.actor.root.position.clone(), to: to.clone(), t: 0, dur, end });
  });
  const view = () => {
    ourCam = true;
    g.camTask = { target: glass.clone(), yaw: 0, pitch: VIEW_PITCH, dist: VIEW_DIST, catAt: new THREE.Vector3(CAT_SEAT.x, HOLD.y, CAT_SEAT.z) };
  };
  const unview = () => { if (ourCam) { g.camTask = null; ourCam = false; } };
  const blink = (on: boolean) => { blinking = on; if (!on) lights.forEach((m, i) => { m.emissiveIntensity = lightWas[i]; }); };
  const reset = () => {
    phase = 'idle'; order = []; next = 0; glow = 0; wave = 0; run++;
    withdrawCard(CARD.id);
    for (const s of swims) s.end();
    swims = [];
    for (const n of [...held]) home(n);
    trail.mesh.visible = false; blink(false); unview();
    onRing();
  };

  const ask = async () => {
    if (gone || phase !== 'idle' || !due()) return;
    const me = ++run;
    phase = 'ask'; said = [];
    host.recall();
    sfx('chime');
    await say(VOYAGE_LINES.ask, WHO.pantsyr);
    if (gone || me !== run) return;
    phase = 'in';
    // under the fade: she by the porthole, he beside it, looking out (placed the frame she is there: update)
    if (!hold.enter(SEAT, Math.PI, () => { if (me === run && !gone) void pick(me); })) reset();
  };
  /** He sits by the porthole, looking out (once). */
  const seatHim = () => { if (!held.has(pantsyr)) place(pantsyr, HIS_SEAT.x, HOLD.y, HIS_SEAT.z, Math.atan2(glass.x - HIS_SEAT.x, glass.z - HIS_SEAT.z)); };
  const pick = async (me: number) => {
    // seated here too, not only by the frame she is in the hold: the hold's move (./hold.ts) brings her in and calls this
    // on two timers of the wall clock, and on a slow machine (a frame of a second) no frame may come between them - he
    // stayed home (the gate of 829ff515, CI 47942476044)
    seatHim();
    phase = 'pick';
    view();
    void say(VOYAGE_LINES.pick);
    const i = await chooseOne(CARD, ACTS.map((a) => ({ id: `voyage-${a}`, icon: ICON[a], text: t(`sea_trip_${a}`), data: { act: a } })));
    if (gone || me !== run) return;
    if (i < 0) { reset(); return; }
    order = [ACTS[i], ACTS[1 - i]];
    sfx('pop');
    phase = 'knock'; next = 0; glow = 0;
  };
  /** A knock on the glass: the friend of the next act starts. */
  const knock = () => {
    sfx('pop');
    g.sparks.burst(glass.clone().setZ(glass.z + 0.15), '#bff4ff', 12, 0.8);
    void act(order[next]);
  };
  const act = async (a: Act) => {
    const me = run;
    phase = 'act';
    const who = a === 'light' ? 'iskorka' : 'bulk', n = who === 'iskorka' ? iskorka : bulk;
    place(n, ...beyond(who, FROM_X).toArray(), Math.PI / 2);
    if (a === 'bubbles') trail.mesh.visible = true; else blink(true);
    await swim(n, beyond(who, 0));
    if (gone || me !== run) return;
    await say(a === 'light' ? VOYAGE_LINES.light : VOYAGE_LINES.bubbles, WHO[who]);
    if (gone || me !== run) return;
    await say(a === 'light' ? VOYAGE_LINES.lightSeen : VOYAGE_LINES.bubblesSeen, WHO.pantsyr);
    if (gone || me !== run) return;
    await swim(n, beyond(who, TO_X));
    if (gone || me !== run) return;
    home(n); trail.mesh.visible = false; blink(false);
    next++;
    if (next < order.length) { phase = 'knock'; glow = 0; return; }
    await monster(me);
  };
  const monster = async (me: number) => {
    phase = 'monster';
    // he comes up from under the window, the seaweed over his cook's hat
    place(kleshnya, ...beyond('kleshnya', 0.2, -1.4).toArray(), 0);
    weed.removeFromParent(); weed.position.set(0, host.middle.kleshnya * 2 + 0.14, 0.02); weed.rotation.set(0, 0, 0); weed.scale.setScalar(1.5);
    kleshnya.actor.root.add(weed);
    await swim(kleshnya, beyond('kleshnya', 0.2), 1.4);
    if (gone || me !== run) return;
    await say(VOYAGE_LINES.monster, WHO.kleshnya);
    if (gone || me !== run) return;
    await say(VOYAGE_LINES.monsterSeen, WHO.pantsyr);
    if (gone || me !== run) return;
    await swim(kleshnya, beyond('kleshnya', TO_X), 1.6);
    if (gone || me !== run) return;
    // the seaweed caught on the ring as he goes
    onRing();
    home(kleshnya);
    phase = 'turn';
    await say(VOYAGE_LINES.turn, WHO.pantsyr);
    if (gone || me !== run) return;
    await swim(pantsyr, new THREE.Vector3(ASIDE.x, HOLD.y, ASIDE.z), 1);
    if (gone || me !== run) return;
    // his idea: the three together in the window, waving
    phase = 'wave'; wave = 0;
    place(iskorka, ...beyond('iskorka', -2.2, 0.35).toArray(), Math.PI / 2);
    place(bulk, ...beyond('bulk', 2.4).toArray(), -Math.PI / 2);
    place(kleshnya, ...beyond('kleshnya', 0.1, -1.2).toArray(), 0);
    trail.mesh.visible = true; blink(true);
    void swim(iskorka, beyond('iskorka', -0.45, 0.35), 1.2);
    void swim(bulk, beyond('bulk', 0.45, 0.1), 1.2);
    void swim(kleshnya, beyond('kleshnya', 0.1, -0.35), 1.2);
    sfx('good');
    g.sparks.burst(glass.clone().setZ(glass.z + 0.2), '#ffd1ec', 26, 2.2);
  };
  const finish = () => {
    phase = 'done';
    if (setMark(ws, VOYAGE_MARK, voyageValue(order), dayKey(new Date()))) g.persist();
    for (const n of [iskorka, bulk, kleshnya]) home(n);
    trail.mesh.visible = false; blink(false); unview();
    host.done();
  };

  const at = inviteAt(pantsyr.pos);
  const spot: Spot = { pos: new THREE.Vector3(at.x, g.groundY(at.x, at.z), at.z), r: INVITE_R, label: 'sea_trip_invite', on: () => due() && phase === 'idle' && !g.busy, run: () => { void ask(); } };

  return {
    spot,
    /** He is in the scene (or still in the hold after it): his talk waits. */
    on: () => phase !== 'idle' && phase !== 'done',
    /** Whether the scene holds `n` away from home now (the world turns and marks only those at home). */
    holds: (n: Npc) => held.has(n),
    /** A tap no task took: on the glass, while it waits for the sign. */
    tap(screenDist: (p: THREE.Vector3) => number): boolean {
      if (phase !== 'knock') return false;
      if (screenDist(glass) > (g.touch ? REACH.touch : REACH.mouse)) return false;
      phase = 'act';
      knock();
      return true;
    },
    update(dt: number) {
      if (gone) return;
      time += dt;
      const hp = g.hero.root.position, inside = hold.inside();
      // he sits by the porthole from the frame she is brought in (the fade still over it)
      if (phase === 'in' && inside) seatHim();
      if (givenUp(phase, hp, inside, pantsyr.pos)) { reset(); return; }
      // the voyage over and she out of the hold: he is home again
      if (phase === 'done' && held.has(pantsyr) && !inside) home(pantsyr);
      for (const s of [...swims]) {
        s.t += dt;
        const k = Math.min(1, s.t / s.dur), e = k * k * (3 - 2 * k);
        s.n.actor.root.position.lerpVectors(s.from, s.to, e);
        const dx = s.to.x - s.from.x, dz = s.to.z - s.from.z;
        if (Math.hypot(dx, dz) > 0.05) { const h = k < 0.85 ? Math.atan2(dx, dz) : 0; s.n.actor.heading = h; s.n.actor.root.rotation.y = h; }
        if (k >= 1) { swims = swims.filter((x) => x !== s); s.end(); }
      }
      // the friends float a little in the window
      for (const n of [iskorka, bulk, kleshnya]) if (held.has(n) && !swims.some((s) => s.n === n)) n.actor.root.position.y += Math.sin(time * 2.2 + n.def.x) * 0.0015;
      if (trail.mesh.visible) { trailAt.copy(bulk.actor.root.position).setY(bulk.actor.root.position.y + host.middle.bulk * 0.4); trail.update(time); }
      if (blinking) { const on = Math.sin(time * 6) > 0 ? 2.4 : 0.3; lights.forEach((m, i) => { m.emissiveIntensity = lightWas[i] * on; }); }
      // on the crab's head in his act, on the ring from then on
      weed.visible = inside && (weed.parent === kleshnya.actor.root || phase === 'turn' || phase === 'wave' || !!voyageOf(marks));
      if (phase === 'knock') {
        // no knock yet: the glass sparkles now and then
        glow += dt;
        if (glow > GLOW_S && Math.floor(glow) !== Math.floor(glow - dt)) g.sparks.burst(glass.clone().setZ(glass.z + 0.15), '#fff3b0', 8, 0.6);
      } else if (phase === 'wave') {
        wave += dt;
        if (wave >= WAVE_S) finish();
      }
    },
    /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`, kind "voyage"). */
    debug: {
      state: () => ({
        due: due(), phase, order: [...order], mark: markOf(ws, VOYAGE_MARK)?.v ?? null, said: [...said], busy: g.busy, inside: hold.inside(),
        glass: { x: glass.x, y: glass.y, z: glass.z }, glowing: phase === 'knock' && glow > GLOW_S, weed: weed.visible, weedOnRing: weed.parent === g.scene,
        held: [...held].map((n) => n.def.id), pantsyrAt: [+pantsyr.actor.root.position.x.toFixed(2), +pantsyr.actor.root.position.z.toFixed(2)],
        view: ourCam,
      }),
    },
    labels: { invite: () => t('sea_trip_invite') },
  };
}
export type VoyagePlay = ReturnType<typeof createVoyagePlay>;

/** His voyage as an episode of the world for the walkthrough (?debug, `__game.episodes`; the kind "voyage", tools/world-pass.mjs). */
export function voyageEpisode(play: VoyagePlay, home: { x: number; z: number }) {
  const at = inviteAt(home);
  return {
    id: VOYAGE_MARK,
    kind: 'voyage',
    due: () => play.debug.state().due,
    meet: { ...at },
    values: [...ACTS],
    get inviteLabel() { return play.labels.invite(); },
    lines: { ...VOYAGE_LINES },
    /** In the hold, by its door: away from the porthole. */
    away: { x: HOLD.x, z: HOLD.z + HOLD.half - 1.1 },
    seat: { ...SEAT },
    state: () => play.debug.state(),
  };
}
