import * as THREE from 'three';
import { season, snowByHour } from './season';

/**
 * The time of day by the device's clock (the customer's «делаем все 4», 2026-12-07 22:58: «вечером тёплый свет… вечер
 * светлый»; ≈23:00 «4 - во всех мирах»): the morning a little pink, the day as every world always looked, the evening
 * warm and low but light - never darker than some four fifths of the day. After 21:00 and till 6:00 it stays the late
 * evening: no night (the lead's word till the customer's answer, 2026-12-08).
 *
 * A layer over every world, whatever its magic: the world sets its light, haze and sky each frame as it always did
 * (its magic, its zones), then `apply` tints them - the sun warmer and lower in power, the sky's light warmer, the haze
 * and the background towards the sunset's peach - and `undo` at the start of the next frame puts back exactly what the
 * world had set, so nothing compounds and a world that sets its light once keeps it. The skies of the worlds read
 * `uDusk` and `uDawn` themselves (the sunset's band at the horizon). Nothing is stored.
 *
 * Under ?debug it is noon (`daytimeState.pinned`, src/game/debug.ts): the walkthrough's pictures stay as they were;
 * `__game.daytime.set(hour)` shows another hour.
 */

/** The evening comes from 16:30 to 18:00; the morning's pink goes from 6:00 to 8:30. */
export const EVENING = [16.5, 18] as const, MORNING = [6, 8.5] as const;
/**
 * The cosy night (the customer's «3 - да», 2026-12-08 06:4x): from 20:00 the evening turns into it, 21:00 - 5:00 it is
 * whole, by 6:00 the morning has it; a deep blue sky with a big bright moon and stars, the light cooler and bluer but
 * never under NIGHT_LOW of the day - everything seen, the game as by day.
 */
export const NIGHT = [20, 21, 5, 6] as const;
export const NIGHT_LOW = 0.6;
/** How much of their own glow the clouds lose at night. */
const CLOUD_DIM = 0.7;
/**
 * The windows and lanterns of the worlds (B of the time of day, 2026-12-09): a glow marked as a lamp (`lamp(m)`) shines
 * up to 1 + LAMP_UP of its own at night, the half of that share at the full evening; a world's shader light reads
 * `uLamps` (0..1, the same share). No light is added: the glow is the material's own, the bloom of tier 2 does the rest.
 */
export const LAMP_UP = 3, LAMP_DUSK = 0.5;
/** The least the light falls to in the evening: the sun's power, the sky's light (of the day's). */
export const SUN_LOW = 0.8, HEMI_LOW = 0.9;
/** The colours the evening and the morning lean to. */
const DUSK = { sun: '#ff9550', hemi: '#ffc896', ground: '#b98a74', haze: '#f5b896' } as const;
/** The morning's golden pink (the customer, 2026-12-08: «разница утро и день - почти не видна»). */
const DAWN = { sun: '#ffbf8a', hemi: '#ffd6c6', haze: '#ffd2bd' } as const;
const NIGHTC = { sun: '#a9bcff', hemi: '#94a8e8', ground: '#55628a', haze: '#3f4f8c' } as const;
/** How far each thing leans to its colour at the full morning and the full night. */
const LEAN_DAWN = { sun: 0.7, hemi: 0.5, haze: 0.5 } as const, LEAN_NIGHT = { sun: 0.85, hemi: 0.65, ground: 0.5, haze: 0.7 } as const;
/** How much nearer the haze comes in the full morning (its mist), of its own nearness. */
const MIST = 0.5;
/** How far each thing leans to its evening colour (0..1) at the full evening. */
const LEAN = { sun: 0.85, hemi: 0.6, ground: 0.35, haze: 0.55 } as const;


/** The evening, the morning and the night (each 0..1) at `hour` (0..24, fractions for minutes). */
export function phaseOf(hour: number): { dusk: number; dawn: number; night: number } {
  const h = ((hour % 24) + 24) % 24;
  const ramp = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const night = h >= 12 ? ramp(NIGHT[0], NIGHT[1], h) : 1 - ramp(NIGHT[2], NIGHT[3], h);
  // the morning comes up as the night goes (5:30 - 6:30), holds, and is gone by 9:30
  const dawn = h < 12 ? Math.min(ramp(NIGHT[2] + 0.5, NIGHT[3] + 0.5, h), 1 - ramp(MORNING[1] - 0.5, MORNING[1] + 1, h)) : 0;
  const dusk = h >= 12 ? Math.min(ramp(EVENING[0], EVENING[1], h), 1 - night) : 0;
  return { dusk, dawn, night };
}

/** The skies' uniforms: how much evening, morning and night they show. */
export const uDusk = { value: 0 }, uDawn = { value: 0 }, uNight = { value: 0 };
/** How lit the lamps are (0 by day, 1 at night): for a world's shader light; a material's glow is marked by `lamp`. */
export const uLamps = { value: 0 };
/** The share of the lamps' light at an evening and a night of these shares. */
export const lampsOf = (dusk: number, night: number): number => Math.min(1, Math.max(LAMP_DUSK * dusk, night));
/**
 * Marks the glow of a window or a lantern: the night makes it shine up to 1 + LAMP_UP·k of its own strength. Give it a
 * material of its own (`mat.own('glow', …)`): a shared `mat.glow` key would carry the mark to any later wearer.
 */
export function lamp<M extends THREE.Material>(m: M, k = 1): M { m.userData.daytimeLamp = k; return m; }

/** The hour the walkthrough set under ?debug (sessionStorage: it lasts through a reload of the page). */
export const DAYTIME_HOUR = 'amw-daytime-hour';
/** The hour pinned under ?debug: noon, or the one the walkthrough set (`__game.daytime.set`). */
function debugHour(): number | null {
  try {
    if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('debug')) return null;
    const h = Number(sessionStorage.getItem(DAYTIME_HOUR) ?? 12);
    return Number.isFinite(h) ? h : 12;
  } catch { return 12; }
}
/** null - the device's clock; a number - that hour (?debug pins it to noon). */
export const daytimeState: { pinned: number | null } = { pinned: debugHour() };

/** The hour now: the pinned one, else the device's (read at most once a second). */
let read = -1e9, readHour = 12;
export function hourNow(now = Date.now()): number {
  if (daytimeState.pinned !== null) return daytimeState.pinned;
  if (now - read > 1000) { const d = new Date(now); readHour = d.getHours() + d.getMinutes() / 60; read = now; }
  return readHour;
}

/**
 * A world's own say (scene.userData.daytime, 0..1 of the evening each takes; 1 when not said): its haze and background,
 * its sun, its sky's light - the sea's water keeps its turquoise (the customer, 2026-11-21), the islands' bright haze
 * would go dull under the whole of the peach.
 */
export interface DaytimeLook { haze?: number; sun?: number; hemi?: number }

type Saved = { c: THREE.Color; was: THREE.Color } | { l: THREE.Light; power: number } | { f: THREE.Fog; near: number } | { m: THREE.MeshStandardMaterial; glow: number };

export interface Daytime {
  /** Back to what the world set (the start of a frame). */
  undo(): void;
  /** The tint of the hour over the scene as the world set it (before the frame is drawn); `always` - the parent chose «always the day». */
  apply(scene: THREE.Scene, always?: boolean): void;
  readonly state: { hour: number; dusk: number; dawn: number; night: number; pinned: number | null };
}

export function createDaytime(): Daytime {
  const saved: Saved[] = [];
  let lights: { hemi: THREE.HemisphereLight[]; sun: THREE.DirectionalLight[]; clouds: THREE.MeshStandardMaterial[]; lamps: THREE.MeshStandardMaterial[] } = { hemi: [], sun: [], clouds: [], lamps: [] }, of: THREE.Scene | null = null, count = -1;
  const c = (x: string) => new THREE.Color(x);
  const cols = {
    sun: c(DUSK.sun), hemi: c(DUSK.hemi), ground: c(DUSK.ground), haze: c(DUSK.haze), dawn_sun: c(DAWN.sun), dawn_hemi: c(DAWN.hemi), dawn_haze: c(DAWN.haze),
    night_sun: c(NIGHTC.sun), night_hemi: c(NIGHTC.hemi), night_ground: c(NIGHTC.ground), night_haze: c(NIGHTC.haze),
  };
  const state = { hour: 12, dusk: 0, dawn: 0, night: 0, pinned: null as number | null };
  const lean = (c: THREE.Color, to: THREE.Color, k: number) => { if (k <= 0) return; saved.push({ c, was: c.clone() }); c.lerp(to, Math.min(1, k)); };
  const power = (l: THREE.Light, k: number) => { if (k === 1) return; saved.push({ l, power: l.intensity }); l.intensity *= k; };
  const near = (f: THREE.Fog, k: number) => { if (k === 1) return; saved.push({ f, near: f.near }); f.near *= k; };
  return {
    state,
    undo() {
      for (let i = saved.length - 1; i >= 0; i--) { const s = saved[i]; if ('c' in s) s.c.copy(s.was); else if ('f' in s) s.f.near = s.near; else if ('m' in s) s.m.emissiveIntensity = s.glow; else s.l.intensity = s.power; }
      saved.length = 0;
    },
    apply(scene, always = false) {
      // the parent's «always the day» (save.daytime 'day'): noon - but the walkthrough's lever still shows its hour
      state.hour = always && daytimeState.pinned === null ? 12 : hourNow(); state.pinned = daytimeState.pinned;
      const { dusk, dawn, night } = phaseOf(state.hour);
      state.dusk = dusk; state.dawn = dawn; state.night = night;
      uDusk.value = dusk; uDawn.value = dawn; uNight.value = night; uLamps.value = lampsOf(dusk, night);
      snowByHour(season.place, dusk, dawn, night);   // the snow's own colour leans cold with the hour (./season.ts)
      if (dusk <= 0 && dawn <= 0 && night <= 0) return;
      // the lights of the scene: found again when the scene or its number of children changes (a world built, a room)
      if (scene !== of || scene.children.length !== count) {
        of = scene; count = scene.children.length; lights = { hemi: [], sun: [], clouds: [], lamps: [] };
        scene.traverse((o) => {
          if (o instanceof THREE.HemisphereLight) lights.hemi.push(o); else if (o instanceof THREE.DirectionalLight) lights.sun.push(o);
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m?.userData?.daytimeCloud && !lights.clouds.includes(m)) lights.clouds.push(m);
          if (typeof m?.userData?.daytimeLamp === 'number' && !lights.lamps.includes(m)) lights.lamps.push(m);
        });
      }
      const look = (scene.userData.daytime ?? {}) as DaytimeLook, haze = look.haze ?? 1, sunK = look.sun ?? 1, hemiK = look.hemi ?? 1;
      // the sun stays where the world set it: a lower one cast longer shadows, but its shadow took in more of the scene -
      // six draws more in the first world (the walkthrough's step, 2026-12-08), where the S22 is at its limit
      for (const s of lights.sun) {
        lean(s.color, cols.sun, LEAN.sun * dusk * sunK); lean(s.color, cols.dawn_sun, LEAN_DAWN.sun * dawn * sunK); lean(s.color, cols.night_sun, LEAN_NIGHT.sun * night * sunK);
        power(s, (1 - (1 - SUN_LOW) * dusk * sunK) * (1 - (1 - NIGHT_LOW) * night * sunK));
      }
      for (const h of lights.hemi) {
        lean(h.color, cols.hemi, LEAN.hemi * dusk * hemiK); lean(h.groundColor, cols.ground, LEAN.ground * dusk * hemiK); lean(h.color, cols.dawn_hemi, LEAN_DAWN.hemi * dawn * hemiK);
        lean(h.color, cols.night_hemi, LEAN_NIGHT.hemi * night * hemiK); lean(h.groundColor, cols.night_ground, LEAN_NIGHT.ground * night * hemiK);
        power(h, (1 - (1 - HEMI_LOW) * dusk * hemiK) * (1 - (1 - NIGHT_LOW) * night * hemiK));
      }
      const fog = scene.fog as THREE.Fog | null;
      const tintHaze = (col: THREE.Color) => { lean(col, cols.haze, LEAN.haze * dusk * haze); lean(col, cols.dawn_haze, LEAN_DAWN.haze * dawn * haze); lean(col, cols.night_haze, LEAN_NIGHT.haze * night * haze); };
      if (fog) { tintHaze(fog.color); near(fog, 1 - MIST * dawn * haze); }
      if (scene.background instanceof THREE.Color) tintHaze(scene.background);
      // the clouds' own glow dims at night and they take its blue (the meadow's cloudPack marks them)
      for (const m of lights.clouds) if (night > 0) {
        saved.push({ m, glow: m.emissiveIntensity }); m.emissiveIntensity *= 1 - CLOUD_DIM * night;
        lean(m.color, cols.night_haze, 0.5 * night); lean(m.emissive, cols.night_hemi, 0.6 * night);
      }
      // the windows and lanterns shine up as the light goes
      const lit = uLamps.value;
      if (lit > 0) for (const m of lights.lamps) { saved.push({ m, glow: m.emissiveIntensity }); m.emissiveIntensity *= 1 + LAMP_UP * lit * (m.userData.daytimeLamp as number); }
    },
  };
}

/** The one layer of the game (src/game/loop.ts plays it; ?debug reads it). */
export const daytime = createDaytime();
