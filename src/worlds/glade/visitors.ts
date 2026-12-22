import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { mulberry32 } from '../../core/util';
import { EAT_S, stepTowards } from '../../game/build/guest-run';
import { GUESTS, JOY_S, MOUTH, makeGuest, type Guest, type GuestId, type GuestPose } from '../../game/build/guests';
import type { Plant } from '../../game/build/plants';
import type { Game } from '../../game/context';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { cropsOf, take } from './harvest';
import { eatTreat, treatsOf } from './kitchen-rules';
import { guestOf, guestsOf, HOMES, PLANT_OF } from './visitor-rules';

/**
 * The guests of «Моя галявина» (PLAY-68; the customer's «по гостям - 2», 2026-12-06 12:50): the carrot's rabbit, the
 * pumpkin's mouse, the sunflower's tit, the strawberry's snail - nameless. A guest comes when the first crop of its plant
 * is picked: from the edge of the meadow to its own place by the plot, and stays (`worlds.glade.guests`), pottering about
 * there. With a crop of its plant in the store, «Нагодувати» at it: a bowl at its nose, it eats, then it is glad.
 * Their shapes are src/game/build/guests.ts; here - where they go, the bowl and their joy.
 */

/** m/s a guest walks (hops) to its place; m: how far from its place it potters. */
const SPEED = 1.1, POTTER = 1.3;
/** m: «Нагодувати» shows with her this near a guest. */
export const FEED_REACH = 1.8;

type Doing = 'come' | 'stand' | 'walk' | 'eat' | 'joy';
interface Visitor {
  id: GuestId; g: Guest; doing: Doing; t: number; until: number; to: THREE.Vector3; home: THREE.Vector3; heading: number; joys: number;
  /** Its bowl; whether this meal is the cat's treat (nothing taken, no word of feeding). */
  bowl: THREE.Mesh; treat: boolean;
  /** Its house's door (./houses.ts), if it lives in one: it stands there facing out, now and then a step out and back. */
  house: { x: number; z: number; facing: number } | null; out: boolean;
  /** A meal at a feeder it walks to (./feeders.ts): eaten as it gets there; then back to its place. */
  meal: { at: THREE.Vector3; eaten(): boolean | 'joy'; run: boolean } | null; back: boolean;
  /** m it potters from its place; shy (Вушко's first step, ./vushko.ts): it sinks into the burdock as she comes near, `sink` 0..1. */
  potter: number; shy: boolean; sink: number;
  /** Where a shy one hides (its burdock's middle): it runs there as she comes, then sinks. */
  hide: THREE.Vector3 | null;
}

export interface Visitors {
  readonly spots: Spot[];
  update(dt: number): void;
  /** A crop was picked: with the first of its plant, its guest comes. */
  picked(plant: Plant, first: boolean): void;
  /** The cat's treat for the guests named (or all of them) at their places: each not busy eats from its bowl and is glad; nothing written. How many. */
  treat(who: readonly string[] | 'all'): number;
  /** The guests here now. */
  ids(): GuestId[];
  /**
   * A guest goes to eat at a feeder (./feeders.ts): `eaten` takes the crop as it gets there (false - none left: it goes
   * back with nothing; 'joy' - nothing to eat there, it is glad of the place: Вушко's new thing, ./vushko.ts). `run` - it
   * runs there. False - it is busy now (coming, eating, glad, on its way).
   */
  visit(id: string, at: { x: number; z: number }, eaten: () => boolean | 'joy', run?: boolean): boolean;
  /** Where a guest is now (its own vector, not to be changed); null - not here. */
  at(id: GuestId): THREE.Vector3 | null;
  /** The guests free to go to a feeder now. */
  idle(): GuestId[];
  /** A guest's house (./houses.ts): it goes to its door and lives there; null - back to its place by the plot. */
  house(id: string, door: { x: number; z: number; facing: number } | null): void;
  /**
   * A guest's own place moved (Вушко's steps, ./vushko.ts): it stands there now (`now`) or hops there; `potter` m it
   * potters from it, `shy` - it hides as she comes near.
   */
  rehome(id: GuestId, at: { x: number; z: number }, o?: { now?: boolean; potter?: number; shy?: boolean; hide?: { x: number; z: number } | null }): void;
  /** A tap near a guest: its hop of joy and the heart over it (true); false - none near, or busy, or hiding. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  readonly levers: {
    list(): { id: GuestId; doing: Doing; house: { x: number; z: number; facing: number } | null; at: [number, number]; home: [number, number]; sink: number; joys: number }[];
    feed(id: GuestId): boolean;
    arrive(id: GuestId): void;
  };
}

/** What the place does as a guest comes to its place and as one is fed (the cat's words, ./words.ts). */
export interface VisitorHooks {
  onArrived?(id: GuestId): void; onFed?(id: GuestId): void; /** A guest treated with one of her treats (./kitchen.ts). */ onTreated?(id: GuestId): void;
  /** A guest tapped and glad: the heart over it (./heart.ts), at the point given. */
  onTapJoy?(id: GuestId, above: THREE.Vector3): void;
}
/** m a shy guest sinks into its burdock (the rabbit: its ears stay above the leaves); m she is near for it to hide. */
const SINK = 0.36, SHY_NEAR = 3.2, HIDE_SPEED = 2.4;

export function createVisitors(g: Game, scope: WorldScope, ground: (x: number, z: number) => number, hooks: VisitorHooks = {}): Visitors {
  const ws = g.ws as unknown as Record<string, unknown>;
  const rnd = mulberry32(31);
  const all: Visitor[] = [];
  // a bowl each (the cat's treat feeds them all at once, src/game/glade-plot.ts), one geometry and material for all
  const bowlGeo = new THREE.CylinderGeometry(0.14, 0.1, 0.07, 12), bowlMat = new THREE.MeshStandardMaterial({ color: '#f2c38b', roughness: 0.8 });
  scope.own(() => { bowlGeo.dispose(); bowlMat.dispose(); });

  const place = (id: GuestId, from: THREE.Vector3 | null) => {
    const home = new THREE.Vector3(HOMES[id].x, 0, HOMES[id].z);
    const g0 = makeGuest(id);
    const at = from ?? home.clone().add(new THREE.Vector3(rnd() - 0.5, 0, rnd() - 0.5));
    g0.root.position.set(at.x, ground(at.x, at.z), at.z);
    g.scene.add(g0.root);
    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    bowl.visible = false; bowl.name = 'guest-bowl';
    g.scene.add(bowl);
    const v: Visitor = { id, g: g0, doing: from ? 'come' : 'stand', t: 0, until: 1 + rnd() * 2, to: home.clone(), home, heading: 0, joys: 0, bowl, treat: false, house: null, out: false, meal: null, back: false, potter: POTTER, shy: false, sink: 0, hide: null };
    all.push(v);
    return v;
  };
  scope.own(() => { for (const v of all) { v.g.root.removeFromParent(); v.g.dispose(); v.bowl.removeFromParent(); } all.length = 0; });
  // those who came before stand at their places
  for (const id of guestsOf(ws)) place(id, null);

  /** A new guest from the edge of the meadow, the side of its place. */
  const arrive = (id: GuestId) => {
    if (all.some((v) => v.id === id)) return;
    const list = guestsOf(ws);
    list.push(id); ws.guests = list; g.persist();
    const h = HOMES[id], a = Math.atan2(h.z, h.x);
    place(id, new THREE.Vector3(Math.cos(a) * 19, 0, Math.sin(a) * 19));
  };
  /** Feeds a guest: with a crop of its plant taken from the store, or (`treat`) the cat's treat - nothing taken. */
  const feed = (v: Visitor, treat = false) => {
    if (v.doing === 'eat' || v.doing === 'joy' || v.doing === 'come') return false;
    if (!treat) { if (!take(ws, PLANT_OF[v.id])) return false; g.persist(); }
    v.doing = 'eat'; v.t = 0; v.until = EAT_S; v.treat = treat;
    // it turns to her; the bowl at its nose, a little ahead of it on the ground
    const p = g.hero.root.position, r = v.g.root.position;
    v.heading = Math.atan2(p.x - r.x, p.z - r.z);
    const m = MOUTH[v.id], ahead = m[2] + 0.12;
    v.bowl.position.set(r.x + Math.sin(v.heading) * ahead, ground(r.x, r.z) + 0.035, r.z + Math.cos(v.heading) * ahead);
    v.bowl.visible = true;
    sfx('pop');
    return true;
  };

  const joy = (v: Visitor) => { v.doing = 'joy'; v.t = 0; v.until = JOY_S * 2; v.joys++; };

  const step = (v: Visitor, dt: number) => {
    v.t += dt;
    const r = v.g.root.position;
    const walkTo = (speed: number) => {
      const h = stepTowards(r, v.to, speed, dt, ground);
      if (h === null) return true;
      v.heading = h;
      return false;
    };
    let pose: GuestPose = 'stand';
    switch (v.doing) {
      case 'come': pose = 'walk'; if (walkTo(SPEED)) { v.doing = 'stand'; v.t = 0; v.until = 1.5; g.sparks.burst(r.clone().setY(r.y + 0.4), '#fff2a8', 14, 1.6); hooks.onArrived?.(v.id); } break;
      case 'walk':
        pose = 'walk';
        if (v.meal) {
          // to a feeder: there it eats (no bowl - the feeder is its bowl), is glad, and goes back
          if (walkTo(v.meal.run ? HIDE_SPEED : SPEED * 0.6)) {
            const m = v.meal; v.meal = null;
            const got = m.eaten();
            if (got === 'joy') { v.back = true; joy(v); sfx('good'); g.sparks.burst(r.clone().setY(r.y + 0.5), '#ffd1ec', 22, 2.2); }
            else if (got) { v.doing = 'eat'; v.t = 0; v.until = EAT_S; v.treat = true; v.back = true; } else { v.back = true; v.doing = 'joy'; v.t = 0; v.until = 0.1; }
          }
          break;
        }
        if (walkTo(SPEED * 0.5) || (!v.house && v.t > 6)) {
          v.doing = 'stand'; v.t = 0;
          v.until = v.house ? (v.out ? 1.5 : 6 + rnd() * 4) : 2 + rnd() * 3;
          if (v.house && !v.out) v.heading = v.house.facing;
        }
        break;
      case 'stand':
        pose = v.t % 5 < 0.7 ? 'hop' : 'stand';
        if (v.house) {
          // at its door, facing out; now and then a step out of it and back
          if (v.t > v.until) {
            v.out = !v.out;
            const d = v.out ? 0.7 : 0;
            v.to.set(v.house.x + Math.sin(v.house.facing) * d, 0, v.house.z + Math.cos(v.house.facing) * d);
            v.doing = 'walk'; v.t = 0;
          }
        } else if (v.t > v.until) {
          const a = rnd() * Math.PI * 2, d = rnd() * v.potter;
          v.to.set(v.home.x + Math.cos(a) * d, 0, v.home.z + Math.sin(a) * d);
          v.doing = 'walk'; v.t = 0;
        }
        break;
      case 'eat':
        pose = 'eat';
        if (v.t > v.until) { v.bowl.visible = false; joy(v); sfx('good'); if (!v.treat) hooks.onFed?.(v.id); g.sparks.burst(r.clone().setY(r.y + 0.5), '#ffd1ec', 22, 2.2); }
        break;
      case 'joy':
        pose = 'joy';
        if (v.t > v.until) {
          if (v.back) {
            // back from a feeder: to its door, or its place
            v.back = false;
            const to = v.house ?? v.home;
            v.to.set(to.x, 0, to.z); v.doing = 'walk'; v.t = 0;
          } else { v.doing = 'stand'; v.t = 0; v.until = 2 + rnd() * 2; }
        }
        break;
    }
    // shy (Вушко's first step): with her near it stays and sinks into the burdock, ears above the leaves; she goes - it comes up
    if (v.shy || v.sink > 0) {
      const hp = g.hero.root.position, near = v.shy && Math.hypot(hp.x - r.x, hp.z - r.z) < SHY_NEAR;
      // into the burdock's middle first, then down among its leaves
      let hidden = true;
      if (near && v.hide && v.doing !== 'eat' && v.doing !== 'joy') {
        const h = stepTowards(r, v.hide, HIDE_SPEED, dt, ground);
        if (h !== null) { v.heading = h; hidden = false; pose = 'walk'; }
      }
      v.sink = near && hidden ? Math.min(1, v.sink + dt * 4) : Math.max(0, v.sink - dt * 1.2);
      if (near && v.doing === 'walk' && !v.meal) { v.doing = 'stand'; v.t = 0; v.until = 2; v.to.copy(v.home); }
      if (near && hidden) pose = 'stand';
      r.y = ground(r.x, r.z) - v.sink * SINK;
    }
    v.g.root.rotation.y = v.heading;
    v.g.pose(pose, v.t);
  };
  const tapAt = new THREE.Vector3();

  const feedAt = new THREE.Vector3();
  let near: Visitor | null = null;
  const feedSpot: Spot = {
    pos: feedAt, r: FEED_REACH, label: 'glade_feed',
    // the nearest guest with a crop of its plant in the store, not busy eating: the spot moves to it here
    on: () => {
      near = null;
      const p = g.hero.root.position, crops = cropsOf(ws);
      let best = FEED_REACH;
      for (const v of all) {
        if (v.doing === 'eat' || v.doing === 'joy' || v.doing === 'come' || !(crops[PLANT_OF[v.id]] ?? 0)) continue;
        const r = v.g.root.position, d = Math.hypot(r.x - p.x, r.z - p.z);
        if (d < best) { best = d; near = v; feedAt.copy(r); }
      }
      return !!near;
    },
    run: () => { if (near) feed(near); },
  };
  // «Пригостити»: one of her treats (./kitchen.ts) to the nearest guest with no crop of its own plant in the store
  const treatAt = new THREE.Vector3();
  let treated: Visitor | null = null;
  const treatSpot: Spot = {
    pos: treatAt, r: FEED_REACH, label: 'glade_treat',
    on: () => {
      treated = null;
      if (treatsOf(ws) < 1) return false;
      const p = g.hero.root.position, crops = cropsOf(ws);
      let best = FEED_REACH;
      for (const v of all) {
        if (v.doing === 'eat' || v.doing === 'joy' || v.doing === 'come' || (crops[PLANT_OF[v.id]] ?? 0) > 0) continue;
        const r = v.g.root.position, d = Math.hypot(r.x - p.x, r.z - p.z);
        if (d < best) { best = d; treated = v; treatAt.copy(r); }
      }
      return !!treated;
    },
    run: () => { if (treated && feed(treated, true)) { eatTreat(ws); g.persist(); hooks.onTreated?.(treated.id); } },
  };

  return {
    spots: [feedSpot, treatSpot],
    update: (dt) => { for (const v of all) step(v, dt); },
    treat: (who) => all.filter((v) => who === 'all' || who.includes(v.id)).reduce((n, v) => n + (feed(v, true) ? 1 : 0), 0),
    ids: () => all.map((v) => v.id),
    idle: () => all.filter((v) => !v.meal && !v.back && (v.doing === 'stand' || (v.doing === 'walk' && !v.house))).map((v) => v.id),
    at: (id) => all.find((v) => v.id === id)?.g.root.position ?? null,
    visit: (id, at, eaten, run = false) => {
      const v = all.find((x) => x.id === id);
      if (!v || v.meal || v.back || v.doing === 'come' || v.doing === 'eat' || v.doing === 'joy') return false;
      v.meal = { at: new THREE.Vector3(at.x, 0, at.z), eaten, run }; v.out = false;
      v.to.set(at.x, 0, at.z); v.doing = 'walk'; v.t = 0;
      return true;
    },
    house: (id, door) => {
      const v = all.find((x) => x.id === id);
      if (!v) return;
      const same = (v.house && door && v.house.x === door.x && v.house.z === door.z) || (!v.house && !door);
      if (same) return;
      v.house = door ? { ...door } : null; v.out = false;
      if (v.doing === 'come' || v.doing === 'eat' || v.doing === 'joy') return;
      if (door) v.to.set(door.x, 0, door.z); else v.to.copy(v.home);
      v.doing = 'walk'; v.t = 0;
    },
    rehome: (id, at, o = {}) => {
      const v = all.find((x) => x.id === id);
      if (!v) return;
      v.home.set(at.x, 0, at.z);
      if (o.potter !== undefined) v.potter = o.potter;
      if (o.shy !== undefined) v.shy = o.shy;
      if (o.hide !== undefined) v.hide = o.hide ? new THREE.Vector3(o.hide.x, 0, o.hide.z) : null;
      if (v.house || v.meal || v.doing === 'come') return;
      if (o.now) { v.g.root.position.set(at.x, ground(at.x, at.z), at.z); v.doing = 'stand'; v.t = 0; v.to.copy(v.home); }
      else if (v.doing !== 'eat' && v.doing !== 'joy') { v.to.copy(v.home); v.doing = 'walk'; v.t = 0; }
    },
    tap: (screenDist) => {
      if (g.busy) return false;
      let best: Visitor | null = null, bd = g.touch ? 70 : 46;
      for (const v of all) {
        const r = v.g.root.position, d = screenDist(tapAt.set(r.x, r.y + 0.3, r.z));
        if (d < bd) { bd = d; best = v; }
      }
      if (!best || best.doing === 'come' || best.doing === 'eat' || best.meal || best.sink > 0.2) return false;
      if (best.doing !== 'joy') { joy(best); sfx('pop'); }
      const r = best.g.root.position;
      hooks.onTapJoy?.(best.id, new THREE.Vector3(r.x, r.y + 0.75, r.z));
      return true;
    },
    picked: (plant, first) => { const id = guestOf(plant); if (first && id) arrive(id); },
    levers: {
      list: () => all.map((v) => ({ id: v.id, doing: v.doing, house: v.house ? { ...v.house } : null, at: [+v.g.root.position.x.toFixed(2), +v.g.root.position.z.toFixed(2)] as [number, number], home: [v.home.x, v.home.z] as [number, number], sink: +v.sink.toFixed(2), joys: v.joys })),
      feed: (id) => { const v = all.find((x) => x.id === id); return !!v && feed(v); },
      arrive: (id) => { if ((GUESTS as readonly string[]).includes(id)) arrive(id); },
    },
  };
}
