import * as THREE from 'three';
import type { Season } from '../season';
import { AIR_FLOW } from '../lanterns';
import { uDawn, uDusk, uNight } from '../daytime';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { staticGeo } from '../../core/assets';
import { fbm, mulberry32, vnoise } from '../../core/util';
import { instanced, instancedPack, type Cell, type Placement } from '../../core/instancing';
import { propMaterial, uTier, uTime } from '../../core/materials';
import { HASH_GLSL } from '../../core/shader-hash';
import { NIGHT_SKY_GLSL, litShare, phaseNow } from './moon';

/**
 * The look of a meadow (WORLD-29, 2026-12-06): the sky, its haze and lights, the motes of light, the clouds and the
 * grass of the first world, shared with «Моя галявина» - the child's favourite world is the first one, «более
 * детализирован» (the customer's answer 9). The first world calls these with its own numbers (src/worlds/fairy/sky.ts,
 * ./scenery.ts); nothing here knows that world (./meadow.test.ts).
 */

/** How many things of a part the magic of a world (src/worlds/fairy/magic.ts) shows: with none of it, and whole. */
export interface MagicCount { base: number; full: number }
/** How bright a material the magic lights from within: with none of it, and whole. */
export interface MagicGlow { base: number; full: number }
/** A colour of the sky's shader as it is drawn, 0..1 each (not converted: the first world's numbers as they were). */
export type Rgb = readonly [number, number, number];
/** The sky, the haze and the light of a meadow: with no magic and with all of it. */
export interface SkyLook {
  readonly fog: readonly [string, string]; readonly fogNear: number; readonly fogFar: readonly [number, number];
  readonly hemi: readonly [number, number]; readonly sun: readonly [number, number];
  /** The sky's colours at the horizon, in the middle and at the top: with no magic (`uGlow` 0) and with all of it (1). */
  readonly horizon?: readonly [Rgb, Rgb]; readonly mid?: readonly [Rgb, Rgb]; readonly top?: readonly [Rgb, Rgb];
  /** Where the sun is (from the ground towards it), its disc and glare, and the warm band of the magic at the horizon. */
  readonly sunDir?: Rgb; readonly disc?: Rgb; readonly warm?: Rgb;
  /** The lights' colours: the sky and the ground of the hemisphere light, the sun. */
  readonly hemiSky?: string; readonly hemiGround?: string; readonly sunColor?: string;
  /** The sun's shadow: half the side of the square it covers round the heroine and how deep it reaches, m. */
  readonly shadow?: { readonly half: number; readonly far: number };
}

/** The first world's sky (src/worlds/fairy/sky.ts): what a look leaves out. */
export const SKY = {
  horizon: [[1.0, 0.86, 0.80], [1.0, 0.86, 0.90]], mid: [[0.62, 0.84, 1.0], [0.86, 0.80, 1.0]], top: [[0.30, 0.58, 0.98], [0.42, 0.56, 1.0]],
  sunDir: [0.45, 0.62, 0.35], disc: [1.0, 0.9, 0.7], warm: [1.0, 0.82, 0.55],
  hemiSky: '#d6ecff', hemiGround: '#d2dcae', sunColor: '#fff1d6', shadow: { half: 26, far: 120 },
} as const satisfies Required<Omit<SkyLook, 'fog' | 'fogNear' | 'fogFar' | 'hemi' | 'sun'>>;

/**
 * How much of the northern lights the night of the dome shows (0..1): 0 in every place but one whose winter asks for them
 * (the Sky Islands' winter, WORLD-31); that world sets it as it is built and gives it back with its scope.
 */
export const uAurora = { value: 0 };

/** The sky (its shader's `uGlow` is the magic of the world), the haze and the two lights. */
export function skyDome(scene: THREE.Scene, look: SkyLook, radius: number) {
  const fog = new THREE.Fog(look.fog[0], look.fogNear, look.fogFar[0]);
  const v = (c: Rgb) => new THREE.Vector3(c[0], c[1], c[2]);
  const [h0, h1] = look.horizon ?? SKY.horizon, [m0, m1] = look.mid ?? SKY.mid, [t0, t1] = look.top ?? SKY.top;
  const sunDir = v(look.sunDir ?? SKY.sunDir).normalize();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      // uFog is the haze's own colour (the magic changes it, ./magic.ts): the sky at and below the horizon is that
      uniforms: {
        uGlow: { value: 0 }, uFog: { value: fog.color },
        uH0: { value: v(h0) }, uH1: { value: v(h1) }, uM0: { value: v(m0) }, uM1: { value: v(m1) }, uT0: { value: v(t0) }, uT1: { value: v(t1) },
        uSunDir: { value: sunDir }, uDisc: { value: v(look.disc ?? SKY.disc) }, uWarm: { value: v(look.warm ?? SKY.warm) },
        uDusk, uDawn, uNight,
        // the night's moon and stars (./moon.ts): the phase of the date, the game's time (they turn and twinkle with it), the tier
        uMoonPhase: { value: phaseNow() }, uMoonLit: { value: 0 }, uMoonTime: uTime, uMoonTier: uTier,
        uAurora,
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        varying vec3 vDir; uniform float uGlow; uniform vec3 uFog; uniform float uDusk, uDawn, uNight;
        uniform float uMoonPhase, uMoonLit, uMoonTime, uMoonTier, uAurora;
        ${NIGHT_SKY_GLSL}
        uniform vec3 uH0, uH1, uM0, uM1, uT0, uT1, uSunDir, uDisc, uWarm;
        void main(){
          float h = clamp(vDir.y, -0.1, 1.0);
          vec3 horizon = mix(uH0, uH1, uGlow);
          vec3 mid = mix(uM0, uM1, uGlow);
          vec3 top = mix(uT0, uT1, uGlow);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.28, h));
          c = mix(c, top, smoothstep(0.25, 0.95, h));
          float s = max(dot(normalize(vDir), uSunDir), 0.0);
          c += uDisc * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * (0.28 + 0.3 * uGlow));
          c += uWarm * uGlow * 0.12 * (1.0 - smoothstep(0.0, 0.35, h));
          // the hour (../daytime.ts): the evening's horizon peach and rose, a warm glow round the sun, the top only a
          // little deeper - light, never dark; the morning a little pink
          // (linear, as the dome takes its colours: #f0b08a, #e8a9b8, #9fb0e6 - every one under the bloom's 0.9)
          vec3 d = mix(vec3(0.85, 0.43, 0.25), vec3(0.80, 0.40, 0.48), smoothstep(0.0, 0.3, h));
          d = mix(d, vec3(0.35, 0.43, 0.79), smoothstep(0.3, 0.95, h));
          c = mix(c, d, uDusk * 0.75);
          c += vec3(0.6, 0.3, 0.12) * uDusk * pow(s, 6.0) * 0.35;
          // the morning golden pink at the horizon, a warm glow round the sun (linear: #ffc8a0, under the bloom)
          c = mix(c, mix(vec3(0.86, 0.50, 0.36), c, smoothstep(0.0, 0.45, h)), uDawn * 0.6);
          c += vec3(0.5, 0.3, 0.15) * uDawn * pow(s, 8.0) * 0.3;
          // the cosy night: deep blue, lighter at the horizon; stars that twinkle and turn round the pole, a big moon
          // across the sky from the sun in the phase of the date, its glow as bright as its lit share (./moon.ts)
          vec3 aurora = vec3(0.0);
          if (uNight > 0.0) {
            vec3 n = mix(vec3(0.10, 0.12, 0.30), vec3(0.04, 0.07, 0.22), smoothstep(0.0, 0.3, h));
            n = mix(n, vec3(0.015, 0.03, 0.12), smoothstep(0.3, 0.95, h));
            vec3 dn = normalize(vDir);
            bool full = uMoonTier > 0.5;
            vec3 moonDir = normalize(vec3(-uSunDir.x, 0.42, -uSunDir.z));
            float mask, lit;
            vec3 moon = nsMoon(dn, moonDir, 0.065, uMoonPhase, full, mask, lit);
            n += nsStars(dn, uMoonTime, full) * smoothstep(0.05, 0.3, h) * (1.0 - mask);
            // the dark side: the sky a shade darker, no star through it - a new moon is all but unseen, as in the sky
            n = mix(n * (1.0 - 0.12 * mask), moon, lit);
            float m = max(dot(dn, moonDir), 0.0);
            n += vec3(0.25, 0.28, 0.4) * pow(m, 30.0) * 0.6 * uMoonLit;
            // the northern lights of a winter that asks for them (uAurora, 0 elsewhere): green curtains low over the
            // horizon, lilac at their tops, waving slowly round the sky, finely rayed (linear, under the bloom's 0.9)
            // laid over the haze (below): the camera sees the sky only low, where the haze covers it
            float aa = atan(dn.x, dn.z);
            float aBand = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.22, 0.5, h + 0.06 * sin(aa * 3.0 + uMoonTime * 0.1)));
            float aWave = 0.5 + 0.5 * sin(aa * 5.0 + uMoonTime * 0.15 + 1.2 * sin(aa * 11.0 - uMoonTime * 0.23));
            float aRays = 0.6 + 0.4 * sin(aa * 46.0 + 2.0 * sin(aa * 7.0 + uMoonTime * 0.3));
            aurora = mix(vec3(0.08, 0.5, 0.3), vec3(0.32, 0.18, 0.5), smoothstep(0.15, 0.4, h)) * aBand * aWave * aRays * 0.5 * uAurora * uNight;
            c = mix(c, n, uNight);
          }
          c = mix(uFog, c, smoothstep(0.0, 0.16, vDir.y)) + aurora;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -10;
  // round whatever camera draws it, inside its far plane (the camera's reach, ../index.ts): its size is set there
  sky.frustumCulled = false;
  const moonU = (sky.material as THREE.ShaderMaterial).uniforms;
  sky.onBeforeRender = (_r, _s, cam) => {
    sky.position.copy(cam.position); sky.updateMatrixWorld();
    const p = phaseNow(); moonU.uMoonPhase.value = p; moonU.uMoonLit.value = litShare(p);
  };
  scene.add(sky);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight(look.hemiSky ?? SKY.hemiSky, look.hemiGround ?? SKY.hemiGround, look.hemi[0]);
  const sun = new THREE.DirectionalLight(look.sunColor ?? SKY.sunColor, look.sun[0]);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const cam = sun.shadow.camera, sh = look.shadow ?? SKY.shadow;
  cam.left = -sh.half; cam.right = sh.half; cam.top = sh.half; cam.bottom = -sh.half; cam.near = 1; cam.far = sh.far;
  scene.add(hemi, sun, sun.target);
  // the light comes from where the sky draws the sun (the first world: 0.45, 0.62, 0.35 times 60, as it was)
  return { sky, sun, hemi, fog, sunOffset: v(look.sunDir ?? SKY.sunDir).multiplyScalar(60) };
}

/** The look of the motes of light (motes): the first world's numbers by default. */
export interface MotesLook {
  /** Their colour; m: the size of the smallest and how much larger one may be (before the screen's scale). */
  readonly color?: MoteColour; readonly size?: readonly [number, number];
  /** m: how high the lowest floats over the heroine, and how much higher one may. */
  readonly height?: readonly [number, number];
  /** The seed of their places (the first world's: 11). */
  readonly seed?: number;
  /** A second colour for a share of them (0..1): fireflies among the motes, say. */
  readonly second?: { readonly color: MoteColour; readonly share: number } | null;
  /**
   * How much they become fireflies at night (0..1; 1 when not said): warm yellow-green, a little larger, each one
   * flashing in its own beat - the half of it at the full evening (../daytime.ts uNight, uDusk). The sea's plankton: 0.
   */
  readonly night?: number;
  /**
   * m/s: they fall as snowflakes (the winter, WORLD-31), drawn over the colours behind them rather than added to them -
   * white on the snow still seen; 0 (when not said): they float.
   */
  readonly fall?: number;
  /**
   * m: how far a falling one swings to the sides as it falls (a petal, a leaf; 0 when not said - the snow's drift only).
   */
  readonly sway?: number;
  /**
   * Its shape: round (when not said); 'petal' - a little oval; 'leaf' - a long one that turns over as it falls.
   */
  readonly shape?: 'round' | 'petal' | 'leaf';
  /** How many times the world's count (a season's petals and leaves are thicker in the air than the summer's motes; 0 calls). */
  readonly dense?: number;
  /**
   * How far the turbulent wind carries them (times the wind of the lanterns, ../lanterns.ts `airFlow`: eddies of a few
   * metres, some half a metre wide of their way); 0 (when not said): as they were. The first world's.
   */
  readonly air?: number;
}
/**
 * The motes of a season (WORLD-31, docs/worlds/seasons.md: what falls is the motes in another shape and colour, 0 calls):
 * soft snowflakes in the winter, petals in the spring, leaves in the autumn - falling slowly round her, no fireflies at
 * night; the dandelions' fluff in the summer, the fireflies at night kept. Only the first world takes them (its
 * buildMotes); a world may give its own instead (the sea's, the sky's).
 */
export const SEASON_MOTES: Readonly<Partial<Record<Season, MotesLook>>> = {
  winter: { color: [1, 1, 1], size: [0.07, 0.07], height: [0, 9], night: 0, fall: 0.7 },
  spring: { color: '#f59ac0', second: { color: '#fff1f5', share: 0.35 }, size: [0.16, 0.1], height: [0, 9], night: 0, fall: 0.45, sway: 0.5, shape: 'petal', dense: 3 },
  autumn: { color: '#e6a12c', second: { color: '#d4552a', share: 0.45 }, size: [0.12, 0.08], height: [0, 9], night: 0, fall: 0.55, sway: 0.9, shape: 'leaf', dense: 2.5 },
  // the first world's summer of its own (the customer 2026-12-12): the fluff of dandelions drifting down slowly among
  // the warm motes of before, the fireflies at night as ever (its cream under the bloom's threshold)
  summer: { color: [0.8, 0.79, 0.74], second: { color: [1, 0.95, 0.7], share: 0.35 }, size: [0.07, 0.05], height: [0, 7], fall: 0.12, sway: 0.7, dense: 1.6 },
};

/** The fireflies' colour, as the shader writes it. */
export const FIREFLY = [0.78, 1, 0.32] as const;
/**
 * A colour of the motes: as the shader writes it (three numbers 0..1, not converted - the first world's warm white), or
 * any colour of three.js (a CSS colour is taken as sRGB).
 */
export type MoteColour = readonly [number, number, number] | string;
const moteColour = (c: MoteColour) => (typeof c === 'string' ? new THREE.Color(c) : new THREE.Color(c[0], c[1], c[2]));
export const MOTES = { color: [1, 0.95, 0.7] as MoteColour, size: [0.1, 0.1] as const, height: [0.3, 5] as const, seed: 11 };

/**
 * Floating motes of light that always surround the player (wrapped in the shader, no CPU work). `count` of them are
 * drawn with no magic; the buffer holds `extra` times more after them, drawn as the magic comes back.
 */
export function motes(scene: THREE.Scene, worldCount: number, extra: number, look: MotesLook = {}) {
  const count = Math.round(worldCount * (look.dense ?? 1));
  const { color = MOTES.color, size = MOTES.size, height = MOTES.height, seed: seedOf = MOTES.seed, second = null, night = 1, fall = 0, sway = 0, shape = 'round', air = 0 } = look;
  const rnd = mulberry32(seedOf);
  const all = count + Math.round(count * extra);
  const pos = new Float32Array(all * 3), seed = new Float32Array(all);
  for (let i = 0; i < all; i++) {
    pos[i * 3] = rnd() * 60; pos[i * 3 + 1] = height[0] + rnd() * height[1]; pos[i * 3 + 2] = rnd() * 60; seed[i] = rnd() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uCenter = { value: new THREE.Vector3() };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: fall > 0 ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false,
    defines: {
      ...(fall > 0 ? { FALL: fall.toFixed(3), FALL_H: height[1].toFixed(3) } : {}),
      ...(fall > 0 && sway > 0 ? { SWAY: sway.toFixed(3) } : {}),
      ...(shape === 'round' ? {} : { SHAPE: shape === 'leaf' ? '2.4' : '1.5' }),
      ...(air > 0 ? { AIR: air.toFixed(3) } : {}),
    },
    uniforms: { uTime, uCenter, uScale: { value: 1 }, uColor: { value: moteColour(color) }, uColor2: { value: moteColour(second?.color ?? color) },
      uShare: { value: second?.share ?? 0 }, uSize: { value: new THREE.Vector2(size[0], size[1]) },
      uNight, uDusk, uFlyK: { value: night }, uFly: { value: new THREE.Color(FIREFLY[0], FIREFLY[1], FIREFLY[2]) } },
    vertexShader: `
      uniform float uTime; uniform vec3 uCenter; uniform float uScale; uniform float uShare; uniform vec2 uSize; attribute float aSeed; varying float vA; varying float vB;
      uniform float uNight; uniform float uDusk; uniform float uFlyK; varying float vF;
      #ifdef SHAPE
        varying float vSeed;
      #endif
      ${air > 0 ? AIR_FLOW : ''}
      void main(){
        #ifdef SHAPE
          vSeed = aSeed;
        #endif
        vec3 p = position;
        p.x += sin(uTime * 0.3 + aSeed) * 1.5; p.z += cos(uTime * 0.23 + aSeed * 1.3) * 1.5;
        #ifdef FALL
          p.y = ${height[0].toFixed(3)} + mod(p.y - ${height[0].toFixed(3)} - uTime * FALL * (0.8 + 0.4 * fract(aSeed * 1.7)), FALL_H);
          #ifdef SWAY
            p.x += sin(uTime * 1.3 + aSeed * 3.1) * SWAY; p.z += cos(uTime * 1.1 + aSeed * 2.3) * SWAY * 0.6;
          #endif
        #else
          p.y += sin(uTime * 0.5 + aSeed * 2.0) * 0.6;
        #endif
        p.xz = uCenter.xz + mod(p.xz - uCenter.xz + 30.0, 60.0) - 30.0;
        p.y += uCenter.y;
        #ifdef AIR
          p += airFlow(p, uTime) * AIR;
        #endif
        vec4 mv = viewMatrix * vec4(p, 1.0);
        // at night they are fireflies: each flashes in its own beat and dims between (vF: how much of a firefly)
        vF = clamp(max(uNight, 0.5 * uDusk) * uFlyK, 0.0, 1.0);
        float twinkle = 0.45 + 0.55 * sin(uTime * 2.0 + aSeed * 7.0);
        float flash = 0.12 + 0.88 * pow(max(0.0, sin(uTime * (1.1 + 0.6 * fract(aSeed * 3.7)) + aSeed * 5.3)), 6.0);
        vA = mix(twinkle, flash * 2.0, vF) * smoothstep(30.0, 18.0, length(p.xz - uCenter.xz));
        vB = step(fract(aSeed * 7.13), uShare - 0.0001);
        gl_PointSize = uScale * (uSize.x + uSize.y * fract(aSeed)) * (1.0 + 1.6 * vF) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform vec3 uColor2; uniform vec3 uFly; varying float vA; varying float vB; varying float vF;
      #ifdef SHAPE
        uniform float uTime; varying float vSeed;
      #endif
      void main(){
        #ifdef SHAPE
          // an oval turning as it falls: across its long side it is SHAPE times thinner
          float t = uTime * 1.7 + vSeed * 4.0, ct = cos(t), st = sin(t);
          vec2 q = mat2(ct, st, -st, ct) * (gl_PointCoord - 0.5);
          // and a firmer edge than a round mote's glow: a petal or a leaf reads by its outline
          float d = length(q * vec2(1.0, SHAPE)) * 1.6 - 0.3;
        #else
          float d = length(gl_PointCoord - 0.5);
        #endif
        float a = smoothstep(0.5, 0.0, d);
        #ifdef FALL
          gl_FragColor = vec4(mix(mix(uColor, uColor2, vB), uFly, vF), a * min(vA, 1.0));
        #else
          gl_FragColor = vec4(mix(mix(uColor, uColor2, vB), uFly, vF) * a * a * vA, 1.0);
        #endif
      }`,
  });
  geo.setDrawRange(0, count);
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.magicCount = { base: count, full: all } satisfies MagicCount;
  scene.add(pts);
  return { uCenter, uScale: mat.uniforms.uScale };
}

/** Drifting clouds; returns an updater. */
export async function clouds(scene: THREE.Scene) {
  const geos = await Promise.all([1, 2, 3].map((i) => staticGeo(`platformer_game_pack/Cloud_${i}`, 5)));
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffe9f2', emissiveIntensity: 0.35, roughness: 1, fog: false });
  mat.userData.daytimeCloud = true;   // the night dims their glow (../daytime.ts)
  mat.userData.magicGlow = { base: 0.35, full: 0.6 } satisfies MagicGlow;       // lit from within by the magic
  const rnd = mulberry32(8);
  const clouds = Array.from({ length: 16 }, (_, i) => {
    const mesh = new THREE.Mesh(geos[i % 3], mat);
    const a = rnd() * 6.28, r = 60 + rnd() * 120;
    mesh.position.set(Math.cos(a) * r, 38 + rnd() * 30, Math.sin(a) * r);
    mesh.scale.setScalar(1.5 + rnd() * 2.5);
    mesh.rotation.y = rnd() * 6.28;
    scene.add(mesh);
    return { mesh, speed: 0.4 + rnd() * 0.6 };
  });
  return (dt: number) => {
    for (const c of clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 200) c.mesh.position.x = -200;
    }
  };
}

/** The look of grass tufts (grassTufts): the first world's numbers by default. */
/** The clouds of one pack (cloudPack): the first world's look of its clouds by default, drawn in one call. */
export interface CloudLook {
  /** How many, how far from the middle (m), how high (m), how large (times the puff of about 9 m). */
  count?: number; radius?: readonly [number, number]; height?: readonly [number, number]; size?: readonly [number, number];
  /** Their colour, the colour and the strength of the light from within (the magic raises it: MagicGlow), the haze on them. */
  color?: string; glow?: string; glowLevel?: MagicGlow; fog?: boolean;
  /** m/s they drift along +x (each a little faster or slower), and where they wrap round (±m). */
  speed?: readonly [number, number]; wrap?: number; seed?: number;
}
export const CLOUDS = { count: 16, radius: [60, 180], height: [38, 68], size: [1.5, 4], color: '#ffffff', glow: '#ffe9f2', glowLevel: { base: 0.35, full: 0.6 }, fog: false, speed: [0.4, 1], wrap: 200, seed: 8 } as const;

/** A soft cloud of a few round puffs, flat underneath: about 9 m long, 3 m high, under 600 triangles. */
export function cloudGeometry(): THREE.BufferGeometry {
  const puffs: [number, number, number, number][] = [[0, 0, 0, 2.2], [2.3, -0.3, 0.3, 1.7], [-2.3, -0.4, -0.2, 1.6], [1, 0.9, -0.2, 1.5], [-1.1, 0.7, 0.4, 1.4], [3.9, -0.7, 0, 1.1], [-3.8, -0.8, 0.2, 1]];
  const geo = mergeGeometries(puffs.map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.deleteAttribute('uv');
    const p = g.getAttribute('position');
    // flattened underneath: what hangs under the cloud's floor is squashed onto it
    for (let k = 0; k < p.count; k++) if (p.getY(k) + y < -0.9) p.setY(k, -0.9 - y + (p.getY(k) + y + 0.9) * 0.15);
    g.translate(x, y, z);
    return g;
  }), false)!;
  geo.computeVertexNormals();
  return geo;
}

/**
 * The clouds in one draw call (the worlds 2-5, 2026-12-06: 16 meshes were 16 calls): one InstancedMesh of cloudGeometry,
 * lit softly from within; the magic of a world may raise the glow (`material.userData.magicGlow`). `update(dt)` drifts them.
 */
export function cloudPack(scene: THREE.Scene, look: CloudLook = {}) {
  const o = { ...CLOUDS, ...look };
  const mat = new THREE.MeshStandardMaterial({ color: o.color, emissive: o.glow, emissiveIntensity: o.glowLevel.base, roughness: 1, fog: o.fog, flatShading: false });
  // clouds: the night dims their own glow (src/game/daytime.ts), else they would shine white in the dark blue
  mat.userData.daytimeCloud = true;
  mat.userData.magicGlow = o.glowLevel;
  const mesh = new THREE.InstancedMesh(cloudGeometry(), mat, Math.max(1, o.count));
  mesh.count = o.count; mesh.frustumCulled = false; mesh.name = 'clouds';
  const rnd = mulberry32(o.seed);
  const all = Array.from({ length: o.count }, () => {
    const a = rnd() * 6.28, r = o.radius[0] + rnd() * (o.radius[1] - o.radius[0]);
    const pos = new THREE.Vector3(Math.cos(a) * r, o.height[0] + rnd() * (o.height[1] - o.height[0]), Math.sin(a) * r);
    const s = o.size[0] + rnd() * (o.size[1] - o.size[0]);
    return { pos, scale: new THREE.Vector3(s, s * (0.8 + rnd() * 0.3), s), rot: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 0.6 - 0.3), speed: o.speed[0] + rnd() * (o.speed[1] - o.speed[0]) };
  });
  const m = new THREE.Matrix4();
  const update = (dt: number) => {
    all.forEach((c, i) => {
      c.pos.x += c.speed * dt;
      if (c.pos.x > o.wrap) c.pos.x = -o.wrap;
      mesh.setMatrixAt(i, m.compose(c.pos, c.rot, c.scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  scene.add(mesh);
  return { mesh, update };
}

/** Where a drift of flowers grows (driftSpots): open meadow in the noise's patches. The first world's by default. */
export interface DriftField {
  radius: number; center?: { x: number; z: number }; skip(x: number, z: number): boolean;
  /** How large the patches are (the noise's frequency), how much of the ground they take (0..1, higher - less), its seed. */
  scale?: number; edge?: number; offset?: readonly [number, number];
}
/** m: is (x, z) inside a drift of `f` (the noise of the first world's flower drifts, src/worlds/fairy/scenery.ts). */
export const inDrift = (x: number, z: number, f: Pick<DriftField, 'scale' | 'edge' | 'offset'> = {}) => {
  const k = f.scale ?? 0.09, [ox, oz] = f.offset ?? [5, 77];
  return fbm(x * k + ox, z * k + oz, 2) > (f.edge ?? 0.5);
};
/** Up to `n` places in the drifts of `f` (tried at most 30 times each), each with its size and turn. */
export function driftSpots(n: number, f: DriftField, rnd: () => number = mulberry32(3)): Placement[] {
  const out: Placement[] = [], c = f.center ?? { x: 0, z: 0 };
  for (let t = 0; out.length < n && t < n * 30; t++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * f.radius;
    const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    if (f.skip(x, z) || !inDrift(x, z, f)) continue;
    out.push({ x, z, s: 0.7 + rnd() * 0.7, rot: rnd() * 6.28 });
  }
  return out;
}
/**
 * The magic of a world grows more of a drift (src/worlds/fairy/magic.ts reads `userData.magicCount`): cells drawn of
 * `[...base, ...more]` keep the base at their front; each draws only them until the magic comes. `base` - how many of the
 * items were the base. Returns the cells.
 */
export function withMagic(cells: Cell[], base: number): Cell[] {
  for (const { mesh, idx } of cells) {
    const shown = idx.filter((i) => i < base).length;
    mesh.userData.magicCount = { base: shown, full: idx.length } satisfies MagicCount;
    mesh.count = shown;
  }
  return cells;
}

export interface TuftLook {
  /** The colour at the root and at the tip of a blade. */
  readonly base?: string; readonly tip?: string;
  /** m: the shortest blade, and how much taller one may be; a blade's half width at its root. */
  readonly height?: readonly [number, number]; readonly width?: number;
  /** The hue of a tuft's tint (0..1) and how far it wanders over the meadow; its saturation and its lightness and their spread. */
  readonly hue?: readonly [number, number]; readonly sat?: number; readonly light?: readonly [number, number];
  /** How far the wind sways the tips (src/core/materials.ts propMaterial). */
  readonly sway?: number;
}
export const TUFT: Required<TuftLook> = { base: '#6cc254', tip: '#c9ee7c', height: [0.16, 0.2], width: 0.035, hue: [0.24, 0.1], sat: 0.2, light: [0.86, 0.14], sway: 3.2 };

/**
 * The geometry of one tuft (five blades, their colours at the root and the tip) and its swaying material - for a world
 * that places them itself (a pool round the heroine, say). `rnd` draws the blades: the first world's from mulberry32(5).
 */
export function tuftParts(look: TuftLook = {}, rnd: () => number = mulberry32(5)) {
  const L = { ...TUFT, ...look };
  const blades = 5, v: number[] = [], c: number[] = [], nrm: number[] = [];
  const base = new THREE.Color(L.base), tip = new THREE.Color(L.tip);
  for (let b = 0; b < blades; b++) {
    const a = rnd() * 6.28, ox = (rnd() - 0.5) * 0.34, oz = (rnd() - 0.5) * 0.34, h = L.height[0] + rnd() * L.height[1], w = L.width;
    const lx = Math.cos(a) * 0.14, lz = Math.sin(a) * 0.14, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    v.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + lx, h, oz + lz, ox + px, 0, oz + pz, ox - px, 0, oz - pz, ox + lx, h, oz + lz);
    for (let k = 0; k < 2; k++) {
      c.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
      nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return { geo, mat: dewy(propMaterial(L.sway, { roughness: 1 }), L.sway) };
}

/**
 * The dew of the morning on the grass (the customer's «2 - да», 2026-12-08: «роса-искорки на траве»): tiny glints that
 * twinkle on the upper half of the blades while the morning lasts (`uDawn`, ../daytime.ts) - the grass's own shader,
 * no draw call; by day and at night one uniform branch skips it.
 */
function dewy(m: THREE.MeshStandardMaterial, sway: number): THREE.MeshStandardMaterial {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    // its own names: a world's grass may declare uTime itself (the Sweet Land's)
    sh.uniforms.uDewDawn = uDawn; sh.uniforms.uDewTime = uTime;
    sh.vertexShader = 'varying vec3 vDewW;\nvarying float vDewH;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vDewH = position.y;
  #ifdef USE_INSTANCING
    vDewW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vDewW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
    sh.fragmentShader = 'uniform float uDewDawn;\nuniform float uDewTime;\nvarying vec3 vDewW;\nvarying float vDewH;\n' + HASH_GLSL + sh.fragmentShader.replace('#include <opaque_fragment>', `if (uDewDawn > 0.0) {
    float r = pcg13(vDewW * 14.0);   // a drop's cell: the integer hash (src/core/shader-hash.ts)
    float twinkle = 0.5 + 0.5 * sin(uDewTime * 3.0 + r * 40.0);
    outgoingLight += vec3(0.9, 0.95, 1.0) * step(0.982, r) * twinkle * uDewDawn * smoothstep(0.12, 0.3, vDewH) * 0.9;
  }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `sway${sway}|dew`;
  return m;
}

/** Where and how grass tufts grow (grassTufts). */
export interface TuftField {
  /** The height of the ground. */
  ground: (x: number, z: number) => number;
  /** m: the meadow's radius round `center` (by default 0, 0). */
  radius: number; center?: { x: number; z: number };
  /** Where nothing grows (a path, a pond). */
  skip: (x: number, z: number) => boolean;
  /**
   * How thick it grows here, 0..1 (by default 0.7 everywhere): a tuft stays where the meadow's noise is at least 1 minus
   * this - 1 everywhere, 0 nowhere; thicker by a path, say.
   */
  density?: (x: number, z: number) => number;
  /** The seed of the tufts and their places (the first world's: 5). */
  seed?: number;
  /** The tufts' look. */
  look?: TuftLook;
  /**
   * m: tufts are drawn in small cells of the ground that vanish beyond this (the first world's: 38); 0 - in large cells
   * that never vanish; `one` - in one InstancedMesh for the whole meadow (one call, frustum culled as a whole).
   */
  range?: number | 'one';
}

/**
 * Wind-blown grass tufts round a meadow: `count` of them within `radius` of its middle, on `ground`, never where `skip`
 * says, as thick as `density` lets; one call per cell of the ground (or one for all). Returns the meshes drawn.
 */
export function grassTufts(scene: THREE.Scene, count: number, o: TuftField): THREE.InstancedMesh[] {
  const L = { ...TUFT, ...o.look };
  const rnd = mulberry32(o.seed ?? 5);
  const { geo, mat } = tuftParts(L, rnd);
  const cx = o.center?.x ?? 0, cz = o.center?.z ?? 0;
  const items: Placement[] = [];
  let t = 0;
  while (items.length < count && t++ < count * 8) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * o.radius;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (o.skip(x, z)) continue;
    // (0.3 itself by default, not 1 - 0.7: the first world's tufts to the last bit)
    if (vnoise(x * 0.35, z * 0.35) < (o.density ? 1 - o.density(x, z) : 0.3)) continue;
    items.push({ x, z, s: 0.8 + rnd() * 0.9, rot: rnd() * 6.28 });
  }
  const tints = items.map((it) => new THREE.Color().setHSL(L.hue[0] + fbm(it.x * 0.06, it.z * 0.06, 2) * L.hue[1], L.sat, L.light[0] + rnd() * L.light[1]));
  if (o.range === 'one') { const m = instancedPack(scene, o.ground, geo, mat, items, false, tints); return m ? [m] : []; }
  return instanced(scene, o.ground, geo, mat, items, false, tints, undefined, o.range ?? 38).map((c) => c.mesh);
}
