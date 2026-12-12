import * as THREE from 'three';
import { LANDS, LAND_IDS, type LandId } from './layout';

/**
 * The sky of «Заповідник» by its land (docs/worlds/world-6.md «Карта»: the gates between the lands change only the sky and
 * the sound of nature): each land has its own look - the background, the haze, the sun's colour and power, the sky's
 * light - and she walks from one into another over a band at its edge, never with a jump. The yard and the ways between
 * the lands have the reserve's own clear day (./index.ts SKY). The hour's tint of the game lies over it as over every
 * world (src/game/daytime.ts): the world sets its look each frame, the hour tints it after.
 *
 * No colour of a land is lighter than the clear day's (the bloom of tier 2 begins near white, src/core/renderer.ts): the
 * polar land is cooler, not brighter. `lookAt` is plain numbers, tested alone (./land-sky.test.ts).
 */
export interface Look { background: string; haze: string; sun: string; sunPower: number; skyLight: string; groundLight: string; hemiPower: number }

/** The reserve's clear day: the yard and the ways between the lands (./index.ts SKY). */
export const CLEAR_DAY: Look = { background: '#bfe3f7', haze: '#d8eef7', sun: '#fff4e0', sunPower: 2.6, skyLight: '#eef8ff', groundLight: '#cfd8b8', hemiPower: 1.5 };

/** m: the band at a land's edge over which its look comes - half outside its edge, half inside. */
export const BAND = 6;

/** Each land's own look (the yard has the clear day). */
export const LAND_LOOK: Readonly<Record<Exclude<LandId, 'yard'>, Look>> = {
  forest: { background: '#a9d4e6', haze: '#bcdccf', sun: '#fff0d6', sunPower: 2.2, skyLight: '#dcefe0', groundLight: '#9fb88a', hemiPower: 1.35 },
  steppe: { background: '#b9dcef', haze: '#e3e0c4', sun: '#fff0cc', sunPower: 2.7, skyLight: '#f1f0dc', groundLight: '#d6c98e', hemiPower: 1.5 },
  shore: { background: '#9fd3f0', haze: '#cfe6f2', sun: '#fff2e0', sunPower: 2.6, skyLight: '#e6f4fb', groundLight: '#d8d2b0', hemiPower: 1.5 },
  desert: { background: '#d8d4c4', haze: '#ead9b8', sun: '#ffe2b0', sunPower: 2.8, skyLight: '#f6e8cc', groundLight: '#e2c48a', hemiPower: 1.45 },
  polar: { background: '#aac9de', haze: '#c4d7e4', sun: '#e8f0ff', sunPower: 1.9, skyLight: '#d6e4f0', groundLight: '#a9bccb', hemiPower: 1.15 },
};

const smooth = (k: number) => k * k * (3 - 2 * k);
/** How much of a land's look is at (x, z): 1 inside it past the band, 0 outside past the band. */
export function weightOf(land: Exclude<LandId, 'yard'>, x: number, z: number): number {
  const l = LANDS[land], d = Math.hypot(x - l.x, z - l.z);
  return smooth(Math.min(1, Math.max(0, (l.r + BAND / 2 - d) / BAND)));
}

const c1 = new THREE.Color(), c2 = new THREE.Color();
const mix = (a: string, b: string, k: number) => '#' + c1.set(a).lerp(c2.set(b), k).getHexString();
/** The look at (x, z): the clear day `base`, blended into the land she is in (the lands do not touch). */
export function lookAt(base: Look, x: number, z: number): Look {
  let out = base;
  for (const id of LAND_IDS) {
    if (id === 'yard') continue;
    const k = weightOf(id, x, z);
    if (k <= 0) continue;
    const l = LAND_LOOK[id];
    out = {
      background: mix(out.background, l.background, k), haze: mix(out.haze, l.haze, k), sun: mix(out.sun, l.sun, k),
      sunPower: out.sunPower + (l.sunPower - out.sunPower) * k, skyLight: mix(out.skyLight, l.skyLight, k),
      groundLight: mix(out.groundLight, l.groundLight, k), hemiPower: out.hemiPower + (l.hemiPower - out.hemiPower) * k,
    };
  }
  return out;
}

export interface LandSky {
  /** The look laid on for where she stands (each frame, before the hour's tint). */
  update(x: number, z: number): void;
  /** What is laid on now (the walkthrough's measurements). */
  now(): Look;
}

export function createLandSky(scene: THREE.Scene, sun: THREE.DirectionalLight, base: Look): LandSky {
  let hemi: THREE.HemisphereLight | null = null;
  scene.traverse((o) => { if (!hemi && o instanceof THREE.HemisphereLight) hemi = o; });
  let last = base;
  return {
    update(x, z) {
      const l = (last = lookAt(base, x, z));
      if (scene.background instanceof THREE.Color) scene.background.set(l.background);
      if (scene.fog) scene.fog.color.set(l.haze);
      sun.color.set(l.sun); sun.intensity = l.sunPower;
      const h = hemi as THREE.HemisphereLight | null;
      if (h) { h.color.set(l.skyLight); h.groundColor.set(l.groundLight); h.intensity = l.hemiPower; }
    },
    now: () => last,
  };
}
