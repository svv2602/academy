import * as THREE from 'three';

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
/** The least the light falls to in the evening: the sun's power, the sky's light (of the day's). */
export const SUN_LOW = 0.8, HEMI_LOW = 0.9;
/** The colours the evening and the morning lean to. */
const DUSK = { sun: '#ff9550', hemi: '#ffc896', ground: '#b98a74', haze: '#f5b896' } as const;
const DAWN = { sun: '#ffe0e6', hemi: '#ffe8f0', haze: '#fbe2ea' } as const;
/** How far each thing leans to its evening colour (0..1) at the full evening. */
const LEAN = { sun: 0.85, hemi: 0.6, ground: 0.35, haze: 0.55 } as const;
/** How much lower the sun stands in the full evening (its height over her, of the day's): longer shadows. */
const SUN_DOWN = 0.55;

/** The evening (0..1) and the morning (0..1) at `hour` (0..24, fractions for minutes). */
export function phaseOf(hour: number): { dusk: number; dawn: number } {
  const h = ((hour % 24) + 24) % 24;
  const ramp = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  if (h < MORNING[0]) return { dusk: 1, dawn: 0 };                              // the late evening till 6:00
  if (h < MORNING[1]) return { dusk: Math.max(0, 0.6 * (1 - ramp(MORNING[0], MORNING[0] + 1, h))), dawn: 1 - ramp(MORNING[0] + 1, MORNING[1], h) };
  return { dusk: ramp(EVENING[0], EVENING[1], h), dawn: 0 };
}

/** The skies' uniforms: how much evening and morning they show. */
export const uDusk = { value: 0 }, uDawn = { value: 0 };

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

type Saved = { c: THREE.Color; was: THREE.Color } | { l: THREE.Light; power: number } | { p: THREE.Vector3; was: THREE.Vector3 };

export interface Daytime {
  /** Back to what the world set (the start of a frame). */
  undo(): void;
  /** The tint of the hour over the scene as the world set it (before the frame is drawn). */
  apply(scene: THREE.Scene): void;
  readonly state: { hour: number; dusk: number; dawn: number; pinned: number | null };
}

export function createDaytime(): Daytime {
  const saved: Saved[] = [];
  let lights: { hemi: THREE.HemisphereLight[]; sun: THREE.DirectionalLight[] } = { hemi: [], sun: [] }, of: THREE.Scene | null = null, count = -1;
  const c = (x: string) => new THREE.Color(x);
  const cols = { sun: c(DUSK.sun), hemi: c(DUSK.hemi), ground: c(DUSK.ground), haze: c(DUSK.haze), dawn_sun: c(DAWN.sun), dawn_hemi: c(DAWN.hemi), dawn_haze: c(DAWN.haze) };
  const state = { hour: 12, dusk: 0, dawn: 0, pinned: null as number | null };
  const lean = (c: THREE.Color, to: THREE.Color, k: number) => { if (k <= 0) return; saved.push({ c, was: c.clone() }); c.lerp(to, k); };
  const power = (l: THREE.Light, k: number) => { if (k === 1) return; saved.push({ l, power: l.intensity }); l.intensity *= k; };
  return {
    state,
    undo() {
      for (let i = saved.length - 1; i >= 0; i--) { const s = saved[i]; if ('c' in s) s.c.copy(s.was); else if ('p' in s) s.p.copy(s.was); else s.l.intensity = s.power; }
      saved.length = 0;
    },
    apply(scene) {
      state.hour = hourNow(); state.pinned = daytimeState.pinned;
      const { dusk, dawn } = phaseOf(state.hour);
      state.dusk = dusk; state.dawn = dawn;
      uDusk.value = dusk; uDawn.value = dawn;
      if (dusk <= 0 && dawn <= 0) return;
      // the lights of the scene: found again when the scene or its number of children changes (a world built, a room)
      if (scene !== of || scene.children.length !== count) {
        of = scene; count = scene.children.length; lights = { hemi: [], sun: [] };
        scene.traverse((o) => { if (o instanceof THREE.HemisphereLight) lights.hemi.push(o); else if (o instanceof THREE.DirectionalLight) lights.sun.push(o); });
      }
      const look = (scene.userData.daytime ?? {}) as DaytimeLook, haze = look.haze ?? 1, sunK = look.sun ?? 1, hemiK = look.hemi ?? 1;
      for (const s of lights.sun) {
        lean(s.color, cols.sun, LEAN.sun * dusk * sunK); lean(s.color, cols.dawn_sun, 0.35 * dawn * sunK);
        power(s, 1 - (1 - SUN_LOW) * dusk * sunK);
        // lower over her (the world set it over her this frame): the evening's long shadows
        if (s.castShadow && dusk > 0) {
          saved.push({ p: s.position, was: s.position.clone() });
          s.position.y = s.target.position.y + (s.position.y - s.target.position.y) * (1 - SUN_DOWN * dusk);
        }
      }
      for (const h of lights.hemi) {
        lean(h.color, cols.hemi, LEAN.hemi * dusk * hemiK); lean(h.groundColor, cols.ground, LEAN.ground * dusk * hemiK); lean(h.color, cols.dawn_hemi, 0.3 * dawn * hemiK);
        power(h, 1 - (1 - HEMI_LOW) * dusk * hemiK);
      }
      const fog = scene.fog as THREE.Fog | null;
      if (fog) { lean(fog.color, cols.haze, LEAN.haze * dusk * haze); lean(fog.color, cols.dawn_haze, 0.3 * dawn * haze); }
      if (scene.background instanceof THREE.Color) { lean(scene.background, cols.haze, LEAN.haze * dusk * haze); lean(scene.background, cols.dawn_haze, 0.3 * dawn * haze); }
    },
  };
}

/** The one layer of the game (src/game/loop.ts plays it; ?debug reads it). */
export const daytime = createDaytime();
