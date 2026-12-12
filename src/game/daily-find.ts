/**
 * The find of the day (PLAY-26, the customer's word of 2026-11-21): the finds of a world's collections lie once
 * (PLAY-25), so a world with collections lays one more find out each day - one of its kinds, at one of its places
 * (`WorldDef.daily.places`, checked off the path and the other finds by the world's own test) - as the hub's feather
 * of the day does. It goes to the stash alone (src/game/stash.ts): not into `ws.found`, not into the book. The day it
 * was taken is the world's `ws.daily` (an optional field, no new version); the next day another lies out.
 */
import * as THREE from 'three';
import { sfx } from '../core/audio';
import { willSay } from '../core/voice';
import type { WorldState } from '../core/save';
import { COLLECT_KINDS, floorOf, gotFlag, reaches, setKindsOf, specialOf, type CollectDef, type CollectKind } from './collections';
import { dayKey } from './playtime';
import { addToStash } from './stash';
import { sowFirst } from './garden';
import type { Game } from './context';
import { perform } from './hero-acts';
import { onTask, worldTaskOf } from './worldtasks/core';

/** A world's places for its find of the day (the map's metres). */
export interface DailyDef { readonly places: readonly { readonly x: number; readonly z: number }[] }
/** The day the walkthrough takes as today (?debug), null - the local date. */
export const dailyState: { day: string | null } = { day: null };
export const dailyDay = (now = Date.now()): string => dailyState.day ?? dayKey(new Date(now));

/**
 * Where the find of the day of a world lies for that day instead of its place, until the page is left: a world's wonder
 * (PLAY-55, the hiding place at the tree of the first world's drawing) moves today's find, if it is still to be taken,
 * behind the branches parted there - the same find, no other. Null - at its place.
 */
export const dailyShift: { at: { world: string; day: string; x: number; z: number } | null } = { at: null };

/** The number of a day: days since 2026-01-01 (any day key of `dayKey`). */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 0, 1)) / 86_400_000);
}

/** A small hash of a world's id, so that the worlds do not do the same on the same day (the finds grown again too, ./regrow.ts). */
export const seedOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);

/** m: the cat tells of a special find of the day as she comes this near (PLAY-41). */
export const SPECIAL_NEAR = 14;
/** A world's special find (PLAY-41) is its find of the day one day in SPECIAL_EVERY. */
export const SPECIAL_EVERY = 3;
/**
 * The walkthrough's lever (?debug only, src/game/debug.ts `__game.collect.special`): held, no day is special - a pass
 * plays the same whatever the date (the lead's rule for PLAY-41). Under ?debug it is held unless let go; never in the game.
 */
export const specialHold = { held: false };
/** Whether `day` is a special day of the world `id`: the days of the worlds are set apart by their ids, so most days one world has it. */
export const specialDay = (id: string, day: string): boolean => !specialHold.held && (dayIndex(day) + seedOf(id)) % SPECIAL_EVERY === 0;

/**
 * What lies out today: its kind and place, or null - the world has none, or it was taken today. On a special day of a
 * world with a special find (PLAY-41) it is that find, at the same place. Asking changes nothing.
 */
export function dailyOf(world: { id?: string; daily?: DailyDef; collect?: CollectDef }, ws: Partial<WorldState>, day: string): { kind: CollectKind; x: number; z: number } | null {
  const places = world.daily?.places ?? [], kinds = world.collect ? setKindsOf(world.collect) : [];   // never a piece of the picture (PLAY-29)
  if (!places.length || !kinds.length || ws.daily === day) return null;
  const n = dayIndex(day);
  const shifted = dailyShift.at && dailyShift.at.world === world.id && dailyShift.at.day === day ? dailyShift.at : null;
  const at = shifted ?? places[dailyPlace(places.length, day)];
  const special = world.id && specialDay(world.id, day) ? specialOf(world.id) : undefined;
  return { kind: special ?? kinds[n % kinds.length], x: at.x, z: at.z };
}

/** The day's number kept non-negative (a clock set before 2026 too). */
const dayIndex = (day: string) => ((dayNumber(day) % 1e6) + 1e6) % 1e6;
/** Which of `count` places the find of the day lies at on `day`, taken or not (the finds grown again keep off it, ./regrow.ts). */
export const dailyPlace = (count: number, day: string): number => (dayIndex(day) * 5 + 3) % count;

export type DailyHost = Pick<Game, 'scene' | 'save' | 'ws' | 'world' | 'groundY' | 'hero' | 'sparks' | 'persist' | 'speech'>;

/**
 * The find of the day in the scene: one mesh of the kind's shape (`shapeOf`, `size`, `material` - those of the finds,
 * src/game/collect-items.ts); walked into while she is free to move, it goes to the stash.
 */
export function createDaily(g: DailyHost, shapeOf: (kind: CollectKind) => THREE.BufferGeometry, size: (kind: CollectKind) => number, material: (kind: CollectKind) => THREE.Material) {
  let mesh: THREE.Mesh | null = null, kind: CollectKind | null = null, gone = false, twinkled = -1, told = false;
  const pos = new THREE.Vector3();
  const drop = () => { if (mesh) { g.scene.remove(mesh); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh = null; kind = null; } };
  return {
    /** Where it lies now and what it is (the walkthrough), null - none. */
    at: () => (mesh && kind ? { kind, x: pos.x, y: pos.y, z: pos.z } : null),
    update(_dt: number, time: number, canMove: boolean) {
      if (gone) return;
      const day = dailyDay(), today = dailyOf(g.world, g.ws, day);
      if (!today) { drop(); return; }
      if (kind !== today.kind || !mesh) {
        drop();
        kind = today.kind;
        mesh = new THREE.Mesh(shapeOf(kind), material(kind));
        mesh.name = 'daily-find'; mesh.castShadow = false;
        mesh.scale.setScalar(size(kind));
        g.scene.add(mesh);
      }
      pos.set(today.x, g.groundY(today.x, today.z) + 0.3 + Math.sin(time * 1.6) * 0.05, today.z);
      mesh.position.copy(pos); mesh.rotation.y = time * 0.8;
      // on an open task in the world: not drawn, not taken, no sparkle - back as it was once the task is over (./worldtasks/core.ts onTask)
      const task = worldTaskOf(g);
      mesh.visible = !(task && onTask(task, pos));
      if (!mesh.visible) return;
      // a special find (PLAY-41) sparkles gold twice a second: the shared sparks, no draw call of its own
      if (specialOf(g.world.id) === kind) {
        if (Math.floor(time * 2) !== twinkled) { twinkled = Math.floor(time * 2); g.sparks.burst(pos.clone(), '#ffd95e', 4, 0.9); }
        // the cat tells of it once a visit as she comes near (told only once the planner takes it, as the finds grown again)
        const hp0 = g.hero.root.position;
        if (!told && canMove && Math.hypot(pos.x - hp0.x, pos.z - hp0.z) < SPECIAL_NEAR && willSay('hint')) { told = true; void g.speech.line('special_hi', 'hint', 4000); }
      }
      const hp = g.hero.root.position;
      if (canMove && reaches('run', pos, hp, g.hero.root.scale.x, floorOf(g, hp.x, hp.z))) {
        addToStash(g.save, kind);
        const special = COLLECT_KINDS[kind].world === g.world.id && specialOf(g.world.id) === kind;
        if (special) g.ws.flags[gotFlag(kind)] = true;   // the shop sells it from now on (PLAY-41)
        sowFirst(g.save, g.world.id, day);      // the first seed of the world's bed by the Tree, if none yet (./garden.ts)
        g.ws.daily = day;
        sfx('good');
        perform(['PickUp'], pos);       // she bends for it (shown only: a move on ends it at once, ./hero-acts.ts)
        g.sparks.burst(pos.clone(), '#fff6c8', 26, 3);
        g.persist();
        g.speech.later(special ? 'special_got' : 'daily_find', 4000);      // a word of an event: at the next quiet moment (VOICE-17)
        drop();
      }
    },
    dispose() { gone = true; drop(); },
  };
}
