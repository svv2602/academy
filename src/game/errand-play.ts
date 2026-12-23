/**
 * The errand of the day in a world (the rule: ./errand-rule.ts; the things: ./errand-things.ts). Once the world's
 * finale is done, one of its residents asks a small thing a day: talked to, they say it in place of their words of a
 * meeting again and of a trade of today (src/game/dialogue.ts `errandBy`; their season's request, their wings and their
 * ask of a potion come first); then
 * - `carry`: the thing is in her hands at once (the carrying clips, src/game/hero-acts.ts `carry`); by the one it is for,
 *   «Віддати»;
 * - `collect` / `bring`: three things (one) lie at the named place; she picks each up by walking onto it; with all of
 *   them in her hands, «Віддати» by the asker.
 * Given: the one who gets it says the thanks, ERRAND_STARS stars, the mark `errand_<id>` with today's day. While it
 * goes, the world's sparkles lead to the next thing to pick or to whom it is for (`goal`); while one waits and the
 * world has nothing else to lead to, to the asker (`invite`) - the way on comes first (./arch.ts): until the picture is set
 * and she has been by the Tree, where it wakes the next arch (after the last world - till the feast there), the errand waits by its asker and takes no sparkles. Nothing is lost: an errand taken and left (a reload,
 * another world) is asked again; no timer.
 *
 * Its draw: nothing while no errand goes; one mesh of the things on the ground while she picks them, one of the thing in
 * her hands while she carries it - never both (no shadow).
 */
import * as THREE from 'three';
import { sfx } from '../core/audio';
import { cardsBusy } from '../ui/choice-card';
import type { SpokenKey } from '../ui/strings';
import { wayOnOf } from './arch';
import type { Game } from './context';
import { dailyDay } from './daily-find';
import { DONE, errandDue, errandMark, lastDone, ringOf, thanker, thingsOf, type ErrandDef } from './errand-rule';
import { thingGeometry, thingsGeometry } from './errand-things';
import { carry } from './hero-acts';
import { markOf, stampMark } from './marks';
import type { Spot } from './player';
import type { WorldScope } from './scope';

/** m: the action button «Віддати» round the one it is for (a resident's talk is 3: it stands over it while she carries). */
export const ERRAND_R = 3;
/** m: she picks up a thing on the ground walking this near it. */
export const PICK_R = 1.1;
/** ms each line's bubble stays (a line with no hold keeps it till another comes: src/worlds/sky/letter.ts LETTER_HOLD). */
export const ERRAND_HOLD = 6000;

export type ErrandPhase = 'wait' | 'pick' | 'carry';

export interface ErrandHost {
  readonly list: readonly ErrandDef<SpokenKey>[];
  /** The world's finale is done (ws.final). */
  final(): boolean;
  /** Where the resident `id` stands now (its npc's pos), null - not in the world now. */
  at(id: string): THREE.Vector3 | null;
  /** The resident's face in the bubble. */
  emoji(id: string): string;
  /** The world's own reason to hold the errand back (its scene, its own carrying); unset - none. */
  held?(): boolean;
}

export interface ErrandDebug {
  /** The resident the walkthrough stands by and the places it walks onto, each where it is now. */
  readonly list: readonly ErrandDef[];
  state(): { due: string | null; id: string | null; phase: ErrandPhase; left: number; carried: boolean; ground: boolean; held: boolean; days: Record<string, string> };
  where(): { asker: { x: number; z: number } | null; target: { x: number; z: number } | null; things: { x: number; z: number }[] };
  /** Today's errand is `id` (only ?debug: the walkthrough plays a kind the day's order would not give it); null - by the rule. */
  force(id: string | null): void;
  /** The walkthrough lets the errands go (they are held under ?debug: `errandHold`). */
  release(): void;
}

export interface Errands {
  readonly spots: readonly Spot[];
  update(dt: number, time: number, canMove: boolean): void;
  /** The going errand's next place: a thing to pick, or the one it is for; null - none goes. */
  goal(): THREE.Vector3 | null;
  /** Today's errand waits: its asker; null - none waits. */
  invite(): THREE.Vector3 | null;
  readonly debug: ErrandDebug;
}

const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

/**
 * The walkthrough's hold (as src/game/early-bed-hold.ts): under ?debug no errand is asked until the walkthrough lets them
 * go (`__game.errands.release()`, tools/world-pass.mjs step 4e'') - else every piece played from a save of a world done
 * would meet the asker's errand in place of the talk it plays. Set by src/game/debug.ts; it lasts through the page's reloads.
 */
export const errandHold: { held: boolean } = { held: false };
export const ERRAND_LET = 'amw-errand-let';

/** The errands of the world she is in (one at a time: a world's scope sets it and frees it). */
let current: { by(id: string): (() => Promise<void>) | null } | null = null;
/**
 * The talk of a resident whose chain is done (src/game/dialogue.ts): today's errand of the world is theirs to ask - its
 * start, which says their line; null - none of theirs today, or one goes already.
 */
export const errandBy = (id: string): (() => Promise<void>) | null => current?.by(id) ?? null;

export function createErrands(g: Game, scope: WorldScope, host: ErrandHost): Errands {
  const ws = g.ws, read = (key: string) => markOf(ws, key);
  let forced: string | null = null;
  const due = (): ErrandDef<SpokenKey> | null => {
    if (errandHold.held) return null;
    if (forced !== null) {
      const f = host.list.find((e) => e.id === forced) ?? null;
      return f && host.final() && lastDone(read, f.id) !== dailyDay() ? f : null;
    }
    return errandDue(host.final(), read, dailyDay(), host.list);
  };
  let going: ErrandDef<SpokenKey> | null = null, phase: ErrandPhase = 'wait';
  /** The things still on the ground, where they lie. */
  let left: THREE.Vector3[] = [];

  const ground = new THREE.Mesh(new THREE.BufferGeometry(), material());
  ground.name = 'errand-things'; ground.visible = false; ground.castShadow = false;
  const held = new THREE.Mesh(new THREE.BufferGeometry(), material());
  held.name = 'errand-held'; held.visible = false; held.castShadow = false;
  g.scene.add(ground, held);
  scope.own(() => {
    g.scene.remove(ground, held);
    ground.geometry.dispose(); held.geometry.dispose();
    (ground.material as THREE.Material).dispose(); (held.material as THREE.Material).dispose();
    carry('errand', false);
  });

  const layGround = () => {
    ground.geometry.dispose();
    ground.geometry = going && left.length ? thingsGeometry(going.thing, left.map((p, i) => ({ x: p.x, y: p.y, z: p.z, yaw: i * 2.1 }))) : new THREE.BufferGeometry();
  };
  const holdThing = (e: ErrandDef | null) => {
    held.geometry.dispose();
    held.geometry = (e && thingGeometry(e.thing)) || new THREE.BufferGeometry();
  };
  const say = (key: SpokenKey, who: string) => g.speech.line(key, 'story', ERRAND_HOLD, host.emoji(who));
  const free = () => !g.busy && !cardsBusy() && !(host.held?.() ?? false);
  const target = (): THREE.Vector3 | null => (going ? host.at(thanker(going)) : null);

  /** Today's errand asked: its thing in her hands, or its things at their place; the asker's line (awaited by the talk). */
  const start = async () => {
    const e = due();
    if (!e || going) return;
    going = e;
    sfx('pop');
    const n = thingsOf(e.kind);
    if (n === 0) { phase = 'carry'; holdThing(e); }
    else {
      left = ringOf(e.place!, n).map((p) => new THREE.Vector3(p.x, g.groundY(p.x, p.z), p.z));
      phase = 'pick';
      layGround();
    }
    await say(e.ask, e.from);
  };
  const give = () => {
    const e = going;
    if (!e || phase !== 'carry') return;
    const at = target();
    if (stampMark(ws, errandMark(e.id), DONE, dailyDay())) g.persist();
    phase = 'wait'; going = null; forced = null;
    holdThing(null);
    void say(e.thanks, thanker(e));
    g.addStars(10, g.above(at ?? g.hero.root.position, 1.4));   // ERRAND_STARS: a number in the call (src/game/no-penalties.test.ts; ./errand-rule.test.ts)
  };

  const askerPos = () => { const e = due(); return e && !going ? host.at(e.from) : null; };
  const spots: Spot[] = [
    { pos: new THREE.Vector3(), r: ERRAND_R, label: 'errand_give', on: () => phase === 'carry' && !!target() && free(), run: give },
  ];
  /** The spot stands where the one it is for is now (one may walk: the hedgehog of the forest, the souslik under the oak). */
  const placeSpots = () => {
    const t = target();
    if (t) spots[0].pos.copy(t); else spots[0].pos.set(1e6, 0, 1e6);
  };
  placeSpots();
  const mine = {
    by: (id: string) => {
      const e = due();
      return e && !going && e.from === id && !(host.held?.() ?? false) && host.at(id) ? start : null;
    },
  };
  current = mine;
  scope.own(() => { if (current === mine) current = null; });

  return {
    spots,
    update(_dt, time, canMove) {
      placeSpots();
      carry('errand', phase === 'carry');
      const hp = g.hero.root.position;
      if (phase === 'pick' && canMove && !g.busy) {
        const k = left.findIndex((p) => Math.hypot(p.x - hp.x, p.z - hp.z) < PICK_R);
        if (k >= 0) {
          const [p] = left.splice(k, 1);
          g.sparks.burst(p.clone().setY(p.y + 0.3), '#fff3b0', 14, 0.8);
          sfx('pop');
          layGround();
          if (left.length === 0) { phase = 'carry'; holdThing(going); }
        }
      }
      ground.visible = phase === 'pick' && left.length > 0;
      if (ground.visible) ground.position.y = Math.sin(time * 2.4) * 0.04;
      held.visible = phase === 'carry';
      if (held.visible) {
        held.position.set(hp.x + Math.sin(g.hero.heading) * 0.42, hp.y + 0.72, hp.z + Math.cos(g.hero.heading) * 0.42);
        held.rotation.y = g.hero.heading;
      }
    },
    goal: () => {
      if (phase === 'pick' && left.length) {
        const hp = g.hero.root.position;
        return left.reduce((a, b) => (Math.hypot(a.x - hp.x, a.z - hp.z) <= Math.hypot(b.x - hp.x, b.z - hp.z) ? a : b));
      }
      return phase === 'carry' ? target() : null;
    },
    invite: () => (wayOnOf(g.save, g.worldId) ? null : askerPos()),
    debug: {
      list: host.list,
      state: () => ({
        due: due()?.id ?? null, id: going?.id ?? null, phase, left: left.length, carried: held.visible, ground: ground.visible, held: !free(),
        days: Object.fromEntries(host.list.map((e) => [e.id, lastDone(read, e.id)]).filter(([, d]) => d)) as Record<string, string>,
      }),
      where: () => {
        const e = going ?? due(), a = e ? host.at(e.from) : null, t = e ? host.at(thanker(e)) : null;
        const things = going ? left.map((p) => ({ x: p.x, z: p.z })) : e?.place ? ringOf(e.place, thingsOf(e.kind)) : [];
        return { asker: a && { x: a.x, z: a.z }, target: t && { x: t.x, z: t.z }, things };
      },
      force: (id) => { if (!going) forced = id; },
      release: () => { errandHold.held = false; try { sessionStorage.setItem(ERRAND_LET, '1'); } catch { /* ignore */ } },
    },
  };
}

/** A resident of a world as the errands need it: its id and face, where it stands, whether it is in the world now. */
export interface ErrandNpc { readonly def: { readonly id: string; readonly emoji: string }; readonly pos: THREE.Vector3; readonly here?: boolean }

/** The host of a world's errands from its npcs: a resident out of the world now (`here` false) neither asks nor takes. */
export function npcHost(npcs: readonly ErrandNpc[], list: readonly ErrandDef<SpokenKey>[], final: () => boolean, held?: () => boolean): ErrandHost {
  const of = (id: string) => npcs.find((n) => n.def.id === id);
  return {
    list, final, held,
    at: (id) => { const n = of(id); return n && n.here !== false ? n.pos : null; },
    emoji: (id) => of(id)?.def.emoji ?? '',
  };
}
