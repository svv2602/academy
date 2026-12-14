import * as THREE from 'three';
import { uTime } from '../../core/materials';
import { isWinter, season, type Season } from '../../game/season';
import { damp } from '../../core/util';
import type { Game } from '../../game/context';
import { PART_MAGIC, followMagic, partsMagic, partsTop, type Magic } from '../../game/magic';
import type { WorldScope } from '../../game/scope';
import type { CharacterDef, WorldSky } from '../../game/world';
import { HALF, SCALE, ZONES, type ZoneId } from './layout';
import { paintMaterial } from './landmarks';
import type { SweetCreatures } from './creatures';
import { LIFE_MESHES } from './life';
import type { Scenery } from './scenery';

/**
 * The magic of the Sweet Land (WORLD-09, docs/worlds/world-4.md "Мир оживает"): every ruby given back - a chain of a
 * character finished, Imbir's and Kakao's with the ruby taken in the world (their step `part`) - adds PART_MAGIC, the
 * Ruby of joy restored on the candle brings it to 1. Read from the progress the save holds: nothing new is stored.
 *
 * With no magic the land is pastel and washed out, still light and sweet - only quiet: the chocolate river stands, the
 * carousel does not turn. The magic adds with what is already there - no model, no light more:
 * - 1-2 rubies: the zone of each character whose ruby is back has its full colour again, its glaze (the white icing,
 *   the cream) shines; the rest of the land a little less pale; the sky and the haze rosier, the light a little more;
 *   the river flows and the carousel turns, faster with each ruby;
 * - 3-4: the lollipop trees sway, the lollipops, the candies and the market's awnings glow, caramel butterflies flutter
 *   over the zones;
 * - the Ruby back: the whole land its full colour, sugar sparkling in the air, the characters dance a little.
 * The colour is taken off in the shaders of the land's own materials by where a thing stands (`ZONE_OF`), so one
 * uniform a zone does it for every mesh; the butterflies are the caramel butterflies of the creatures (./creatures.ts,
 * PLAY-11: they land on the lollipops and answer a tap), drawn by the game's flock, the sparkle one mesh of points: the
 * magic adds two draw calls at most.
 */

/** How much of the change a magic `m` brings: more with the first rubies (three give two thirds), as the sea's. */
export const alive = (m: number) => Math.pow(Math.max(0, m), 0.6);
/** The zone of each character (./index.ts FRIENDS stand in them): its colour comes back with its ruby. */
export const ZONE_OF: Readonly<Record<string, ZoneId>> = { pastila: 'square', imbir: 'town', tyanuchka: 'market', kakao: 'mill', polosatik: 'garden' };
/** m: a zone has all of its own colour within the first radius from its middle, none of it past the second. */
export const ZONE_R: readonly [number, number] = [11 * SCALE, 15 * SCALE];
/** How much of their colour the land's things lose with no magic (0: none), and how much nearer white they go: pastel, light. */
export const PALE = 0.7, PALE_LIGHT = 0.08;
/** The grey the colour goes to: a warm one (linear factors) - a plain grey read lilac and dull on the ground (2026-12-14). */
export const PALE_WARM: readonly [number, number, number] = [1.07, 0.99, 0.91];
/** How much of its paleness the land out of the zones loses with all the rubies (the rest goes with the Ruby). */
export const NEUTRAL = 0.7;
/** The roughness of the glaze where it shines (it is 0.85 as made). */
export const GLAZE_ROUGH = 0.3;
/** How much richer than as made the land's colours go with the Ruby back (a paleness under 0). */
export const RICH = 0.18;
/** The cream hills around the land (./scenery.ts): cool and grey with no magic, as made with the rubies, rosy with the Ruby. */
/**
 * The ground of each zone takes a colour of its own as its ruby comes back - the big patches seen from above (the
 * customer, 2026-11-23: "сделать разницу на общем виде заметнее"): how much of it, and the rest of the land's with the Ruby.
 */
export const ZONE_TINT: Readonly<Record<ZoneId, string>> = { square: '#ffc4dc', town: '#f0c08e', market: '#ffc59e', mill: '#e2bf9f', garden: '#bfeccf', bridge: '#ffd9e8', palace: '#ffd9e8' } as Readonly<Record<ZoneId, string>>;
export const TINT = 0.8, REST_TINT = '#ffd3e6', REST = 0.45;
export const CREAM: readonly [string, string, string] = ['#cfcbd8', '#ffebdd', '#ffd9e4'];
/** The winter (WORLD-31): the cream of the hills goes this far to a deeper pink, so the white caps of powder read on it. */
export const WINTER_CREAM = { color: '#ee9fc6', share: 0.65 };
/**
 * The ground in a season: the colour the zones' tints go towards and how far - the winter's sugar white with a blush, not
 * a pink ground; the spring's mint. The white stays under white, or the ground glows into a haze over the frame (the bloom).
 */
export const SEASON_GROUND: Readonly<Partial<Record<Season, { color: string; share: number }>>> = {
  winter: { color: '#c9b9e8', share: 0.65 }, spring: { color: '#96eeb2', share: 0.9 }, autumn: { color: '#ffc27a', share: 0.6 },
};
/** The sky, the haze and the light: with no magic, with all the rubies (the grey build's as taken, ./index.ts SKY), with the Ruby back. */
type Steps = readonly [number, number, number];
export const BACKGROUND: readonly [string, string, string] = ['#f3edf2', '#ffd6ea', '#ffc0de'];
export const HAZE: readonly [string, string, string] = ['#e0d4d8', '#e6dcff', '#f4d2f2'];
/**
 * The dome of the sky (WORLD-30 S1, the meadow's skyDome, named SWEET_DOME_NAME): its horizon, middle and top with no
 * magic - pale like the land -, with all the rubies - peach at the horizon, pink, lilac at the top -, and with the Ruby
 * back - rosier; its warm band at the horizon and the glare round the sun come with the Ruby. Given as colours on the
 * screen (hex), handed to the dome's shader linear - it writes its colour as it is into the linear picture, so a colour
 * on the screen given as it is came out lighter, over the bloom's threshold: the sky glowed and blurred grey round the
 * clouds (pictures of 2026-12-06). Every step stays under that threshold (src/core/renderer.ts, 0.9).
 */
type Rgb3 = readonly [number, number, number];
export const SWEET_DOME_NAME = 'sweet-dome';
export const SWEET_SKY_HEX = {
  horizon: ['#ece7ea', '#ffd9c9', '#ffcbbf'], mid: ['#f3edf2', '#ffd6ea', '#ffc0de'], top: ['#e2e1ea', '#e6d4fa', '#dcc4f6'],
} as const;
const linear = (hex: string): Rgb3 => new THREE.Color(hex).toArray() as unknown as Rgb3;
const steps = (h: readonly [string, string, string]) => h.map(linear) as unknown as readonly [Rgb3, Rgb3, Rgb3];
export const SWEET_SKY_STEPS: { readonly horizon: readonly [Rgb3, Rgb3, Rgb3]; readonly mid: readonly [Rgb3, Rgb3, Rgb3]; readonly top: readonly [Rgb3, Rgb3, Rgb3] } = {
  horizon: steps(SWEET_SKY_HEX.horizon), mid: steps(SWEET_SKY_HEX.mid), top: steps(SWEET_SKY_HEX.top),
};
/** The spring's sky, a clear blue over a pale horizon, and its light haze: the dome's three bands and the air. */
export const SPRING_SKY = { horizon: '#eaf6ff', mid: '#b4dcff', top: '#94c4f8', haze: '#e6f2ff' } as const;
/** The sky of the fair's day: a warm horizon under a blue, and its warm haze. */
export const AUTUMN_SKY = { horizon: '#ffe4c2', mid: '#c2ddff', top: '#9cc4f4', haze: '#ffead2' } as const;
/** The seasons with a sky of their own. */
const SEASON_SKY: Readonly<Partial<Record<Season, typeof SPRING_SKY | typeof AUTUMN_SKY>>> = { spring: SPRING_SKY, autumn: AUTUMN_SKY };
export const SUN_POWER: Steps = [1.75, 2.0, 2.15];
export const HEMI_POWER: Steps = [1.15, 1.25, 1.35];
/** rad/s: the carousel with all the magic; m/s: the river's current. */
export const CAROUSEL_TURN = 0.7, FLOW = 1.2;
/** How hard the lollipop trees sway with all the magic: m at the top of one of 3.6 m. */
export const SWAY = 0.3;
/** The glow of the lollipops and the awnings (times their colour), of the candies (their emissive intensity). */
export const GLOW = 0.45, CANDY_GLOW = 0.35;
/** The caramel butterflies: with 4 rubies, and more with the Ruby. */
export const BUTTERFLIES = 8, BUTTERFLIES_RUBY = 2;
/** The grains of sugar sparkling in the air with the Ruby back; m: how big one is. */
export const SPARKLES = 600, SPARKLE_SIZE = 0.16;
/** m: how high a character hops as it dances; rad: how far it turns from side to side. */
export const DANCE_HOP = 0.12, DANCE_TURN = 0.3;

const clamp01 = (v: number) => THREE.MathUtils.clamp(v, 0, 1);

/** Whether `c`'s chain is done: every step of it taken, its ruby given back. */
export const chainDone = (ws: Pick<Game['ws'], 'quests'>, c: CharacterDef) => (ws.quests[c.id] ?? 0) >= c.steps.length;
/** The magic of the Sweet Land's part of the save: the rubies given back, the Ruby restored. */
export function sweetMagicOf(ws: Pick<Game['ws'], 'quests' | 'final'>, characters: readonly CharacterDef[]): number {
  return partsMagic(characters.filter((c) => chainDone(ws, c)).length, ws.final);
}

/** What a magic `m` makes of each thing it touches, `back` - whose rubies are back, by character (the unit test reads it; the world lays it on). */
export function sweetLook(m: number, back: readonly boolean[]) {
  const a = alive(m), top = partsTop(back.length);
  const ruby = clamp01((m - top) / (1 - top));
  // the 3-4 of the document: nothing with two rubies, half with three, all of it with four
  const lively = clamp01((m - 2 * PART_MAGIC) / (2 * PART_MAGIC));
  const step = (s: Steps) => s[0] + (s[1] - s[0]) * a + (s[2] - s[1]) * ruby;
  return {
    life: a, ruby, lively,
    /** how pale the land is out of the zones, and in each character's zone */
    pale: PALE * (1 - NEUTRAL * a) * (1 - ruby) - RICH * ruby,
    zones: back.map((b) => (b ? 0 : PALE * (1 - ruby)) - RICH * ruby),
    /** 0 - the grey cream, 1 - as made, 2 - rosy */
    cream: a + ruby,
    /** 0 - the pale sky, 1 - the sky taken, 2 - the Ruby's */
    sky: a + ruby,
    sun: step(SUN_POWER), hemi: step(HEMI_POWER),
    carousel: CAROUSEL_TURN * a, flow: FLOW * a,
    sway: lively,
    glow: 0.6 * lively + 0.4 * ruby,
    butterflies: BUTTERFLIES * lively + BUTTERFLIES_RUBY * ruby,
    sparkle: ruby, dance: ruby,
  };
}

/** The uniforms of the land's materials the magic changes (shared by all of them: no program is rebuilt). */
const U = {
  uSweetPale: { value: [0, 0, 0, 0, 0, 0] },                   // the five zones of FRIENDS' order, then the rest
  uSweetZones: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector2()) },
  uSweetSway: { value: 0 }, uSweetGlow: { value: 0 },
  uSweetFlow: { value: 0 }, uSweetStreak: { value: 0 },
  uSweetTint: { value: [0, 1, 2, 3, 4].map(() => new THREE.Color()) }, uSweetRest: { value: new THREE.Color(REST_TINT) },
};

/** What a material of the land does besides its colour: sway (instanced), glow where its colour is `glow`, flow (the river). */
interface Sweeten { sway?: boolean; glow?: string; flow?: boolean; tint?: boolean; soft?: boolean }
/**
 * How much of the land's paleness the life on the ground takes (`soft`, ./life.ts): with no magic the flowers and the
 * sprinkles fully pale were grey stalks and grey litter (the pictures of 2026-12-06), and the child spends most of her time
 * in the land before its rubies; half pale they stay pastel and come to full colour with the magic.
 */
export const SOFT_PALE = 0.5;

/**
 * A material of three with its `defines`: MeshStandardMaterial carries them (three sets STANDARD), but @types/three
 * dropped the field from its type in 0.179.
 */
export type Defined = THREE.MeshStandardMaterial & { defines: Record<string, string> };

/** `base` cloned with the magic's colour by zone (and what `o` adds): the clone is the magic's, the base stays as it was. */
function sweetened(base: THREE.MeshStandardMaterial, name: string, o: Sweeten = {}): THREE.MeshStandardMaterial {
  const m = base.clone() as Defined;
  m.name = `sweet-magic:${name}`;
  const key = new THREE.Color(o.glow ?? '#000000');
  m.defines = { ...m.defines, ...(o.sway ? { SWEET_SWAY: '' } : {}), ...(o.glow ? { SWEET_GLOW: '' } : {}), ...(o.flow ? { SWEET_FLOW: '' } : {}), ...(o.tint ? { SWEET_TINT: '' } : {}), ...(o.soft ? { SWEET_SOFT: '' } : {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uTime, uSweetKey: { value: key } });
    // (a shader of the material's own may declare the time already: once only, or the program does not compile)
    sh.vertexShader = `${/uniform float uTime;/.test(sh.vertexShader) ? '' : 'uniform float uTime;\n'}uniform float uSweetSway;\nvarying vec2 vSweetAt;\n#ifdef SWEET_FLOW\nattribute vec2 flow;\nvarying vec2 vSweetFlow;\n#endif\n`
      + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #if defined(SWEET_SWAY) && defined(USE_INSTANCING)
          // the top of a lollipop tree sways, its foot stays: each tree in its own time
          vec2 sweetRoot = instanceMatrix[3].xz;
          float sweetBend = uSweetSway * ${(SWAY / 13).toFixed(5)} * position.y * position.y;
          transformed.x += sin(uTime * 1.6 + sweetRoot.x * 0.4 + sweetRoot.y * 0.3) * sweetBend;
          transformed.z += cos(uTime * 1.2 + sweetRoot.y * 0.5) * sweetBend * 0.6;
        #endif
        #ifdef SWEET_FLOW
          vSweetFlow = flow;
        #endif`).replace('#include <project_vertex>', `#include <project_vertex>
        {
          vec4 sweetW = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            sweetW = instanceMatrix * sweetW;
          #endif
          vSweetAt = (modelMatrix * sweetW).xz;
        }`);
    sh.fragmentShader = `uniform float uTime;\nuniform float uSweetPale[6];\nuniform vec2 uSweetZones[5];\nuniform float uSweetGlow;\nuniform vec3 uSweetKey;\nuniform float uSweetFlow;\nuniform float uSweetStreak;\nuniform vec3 uSweetTint[5];\nuniform vec3 uSweetRest;\nvarying vec2 vSweetAt;\n#ifdef SWEET_FLOW\nvarying vec2 vSweetFlow;\n#endif\n`
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // pale by where it stands: the zone of a character whose ruby is back has its colour, the rest washed toward white
        float sweetPale = uSweetPale[5];
        for (int i = 0; i < 5; i++) sweetPale = mix(sweetPale, uSweetPale[i], 1.0 - smoothstep(${ZONE_R[0].toFixed(1)}, ${ZONE_R[1].toFixed(1)}, distance(vSweetAt, uSweetZones[i])));
        #ifdef SWEET_SOFT
          sweetPale *= sweetPale > 0.0 ? ${SOFT_PALE.toFixed(2)} : 1.0;
        #endif
        float sweetShine = 1.0 - max(sweetPale, 0.0) / ${PALE.toFixed(3)};
        #ifdef SWEET_TINT
          // the light ground (not the golden ways) takes its zone's colour as the zone's ruby comes back
          float sweetLight = smoothstep(0.5, 0.7, diffuseColor.b); // the cream, not the golden ways (their blue is low)
          diffuseColor.rgb = mix(diffuseColor.rgb, uSweetRest, sweetLight * ${REST.toFixed(2)} * clamp(-uSweetPale[5] / ${RICH.toFixed(3)}, 0.0, 1.0));
          for (int i = 0; i < 5; i++) {
            float sweetIn = 1.0 - smoothstep(${ZONE_R[0].toFixed(1)}, ${ZONE_R[1].toFixed(1)}, distance(vSweetAt, uSweetZones[i]));
            diffuseColor.rgb = mix(diffuseColor.rgb, uSweetTint[i], sweetLight * sweetIn * ${TINT.toFixed(2)} * clamp(1.0 - uSweetPale[i] / ${PALE.toFixed(3)}, 0.0, 1.0));
          }
        #endif
        #ifdef SWEET_FLOW
          // the current: lighter streaks of chocolate running along the river toward the mill's pond
          float sweetStreak = smoothstep(0.55, 1.0, sin(vSweetFlow.x * 0.7 - uSweetFlow + sin(vSweetFlow.y * 2.5 + vSweetFlow.x * 0.3) * 1.2));
          diffuseColor.rgb *= 1.0 + uSweetStreak * sweetStreak * 0.6;
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))) * (sweetPale > 0.0 ? vec3(${PALE_WARM.map((v) => v.toFixed(2)).join(', ')}) : vec3(1.0)), sweetPale);
        diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), max(sweetPale, 0.0) * ${(PALE_LIGHT / PALE).toFixed(3)});`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef USE_COLOR
          // the glaze - the white icing and the cream - shines where the colour is back
          roughnessFactor = mix(roughnessFactor, ${GLAZE_ROUGH.toFixed(2)}, sweetShine * smoothstep(0.75, 0.92, dot(vColor.rgb, vec3(0.299, 0.587, 0.114))));
        #endif`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #if defined(SWEET_GLOW) && defined(USE_COLOR)
          totalEmissiveRadiance += vColor.rgb * uSweetGlow * ${GLOW.toFixed(2)} * (1.0 - smoothstep(0.12, 0.3, distance(vColor.rgb, uSweetKey)));
        #endif`);
  };
  // a material with a shader of its own (the meadow's swaying grass, src/core/materials.ts propMaterial): its change
  // first, then the land's - a clone does not keep it
  const own = Object.prototype.hasOwnProperty.call(base, 'onBeforeCompile') ? base.onBeforeCompile : null;
  const ownKey = own ? `${base.customProgramCacheKey()}|` : '';
  if (own) { const sweeten = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { own.call(base, sh, r); sweeten.call(m, sh, r); }; }
  m.customProgramCacheKey = () => `${ownKey}sweet-magic:${o.sway ? 's' : ''}${o.glow ? 'g' : ''}${o.flow ? 'f' : ''}${o.tint ? 't' : ''}${o.soft ? 'o' : ''}`;
  return m;
}

/** The meshes that sway and glow as lollipops (./scenery.ts), the market's stalls whose awnings glow. */
const LOLLIPOPS = ['lollipops', 'garden-lollipops', 'landmark-garden'];
const LOLLIPOP_RED = '#e8364f', AWNING_YELLOW = '#ffd84a', CANDY_GLOW_COLOUR = '#ffb347';

const SPARKLE_VERTEX = `
uniform float uTime; uniform float uOpacity; uniform float uScale;
attribute float phase;
varying float vA;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position + vec3(0.0, sin(uTime * 0.7 + phase) * 0.3, 0.0), 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float tw = 0.5 + 0.5 * sin(uTime * 3.0 + phase * 7.0);
  vA = uOpacity * tw * tw;
  gl_PointSize = ${SPARKLE_SIZE.toFixed(2)} * (0.4 + 0.6 * tw) * uScale / -mvPosition.z;
  #include <fog_vertex>
}`;
const SPARKLE_FRAGMENT = `
varying float vA;
#include <common>
#include <fog_pars_fragment>
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = vA * (1.0 - d);
  #ifdef USE_FOG
    a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  gl_FragColor = vec4(1.0, 0.97, 0.9, a);
}`;

/** The sugar in the air: one mesh of points over the land, hidden until the Ruby is back. */
export function buildSparkle(scene: THREE.Scene, groundY: (x: number, z: number) => number) {
  const pos = new Float32Array(SPARKLES * 3), phase = new Float32Array(SPARKLES);
  // deterministic: the same grains every entry
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < SPARKLES; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 3), x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.set([x, groundY(x, z) + 0.6 + rnd() * 3.4, z], i * 3);
    phase[i] = rnd() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uOpacity: { value: 0 }, uScale: { value: 500 } }]),
    vertexShader: SPARKLE_VERTEX, fragmentShader: SPARKLE_FRAGMENT, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  material.uniforms.uTime = uTime;
  material.name = 'sugar-sparkle';
  const points = new THREE.Points(geo, material);
  points.name = 'sugar-sparkle'; points.visible = false;
  // a grain is SPARKLE_SIZE m on any screen: the points' size in pixels follows the height of the picture drawn
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer, _s, camera) => {
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 50;
    material.uniforms.uScale.value = renderer.getDrawingBufferSize(size).y / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
  };
  scene.add(points);
  return { points, material };
}

/**
 * The magic of the Sweet Land: built after the scenery and the characters (it gives the land's meshes materials of its
 * own and turns the carousel), its `update` in the frame.
 */
export function createSweetMagic(g: Pick<Game, 'scene' | 'ws' | 'groundY'>, scope: WorldScope,
  o: { sky: WorldSky; scenery: Pick<Scenery, 'spin'>; characters: readonly CharacterDef[]; dancers: readonly THREE.Object3D[]; creatures: Pick<SweetCreatures, 'life'> }): Magic {
  const { scene, ws } = g;
  const ground = SEASON_GROUND[season.now], toward = new THREE.Color(ground?.color ?? '#ffffff'), share = ground?.share ?? 0;
  o.characters.forEach((c, i) => { const z = ZONES[ZONE_OF[c.id]]; U.uSweetZones.value[i].set(z.x, z.z); U.uSweetTint.value[i].set(ZONE_TINT[ZONE_OF[c.id]]).lerp(toward, share); });
  U.uSweetRest.value.set(REST_TINT).lerp(toward, share);
  const winter = isWinter(), frost = new THREE.Color(WINTER_CREAM.color);
  // the land's materials: the shared paint of the shapes, the lollipops', the stalls', the ground's, the river's, the candies'
  const paint = paintMaterial();
  const own = new Map<string, THREE.MeshStandardMaterial>();
  const mine = (key: string, make: () => THREE.MeshStandardMaterial) => own.get(key) ?? (own.set(key, make()), own.get(key)!);
  const was: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }[] = [];
  let candies: THREE.MeshStandardMaterial | null = null;
  const creams: { material: THREE.MeshStandardMaterial; was: THREE.Color }[] = [];
  let hemi: THREE.HemisphereLight | null = null;
  let dome: THREE.ShaderMaterial | null = null;
  scene.traverse((x) => {
    if (x instanceof THREE.HemisphereLight) hemi = x;
    if (x instanceof THREE.Mesh && x.name === SWEET_DOME_NAME && x.material instanceof THREE.ShaderMaterial) dome = x.material;
    if (!(x instanceof THREE.Mesh) || !(x.material instanceof THREE.MeshStandardMaterial)) return;
    const base = x.material;
    if (x.name === 'cream-hills' || x.name === 'cream-rim') { creams.push({ material: base, was: base.color.clone() }); return; }
    let next: THREE.MeshStandardMaterial | null = null;
    if (base === paint) {
      next = LOLLIPOPS.includes(x.name) ? mine('lollipops', () => sweetened(paint, 'lollipops', { sway: true, glow: LOLLIPOP_RED }))
        : x.name === 'market-stalls' ? mine('stalls', () => sweetened(paint, 'stalls', { glow: AWNING_YELLOW }))
          : mine('paint', () => sweetened(paint, 'paint'));
    } else if (x.name === 'sweet-ground') next = mine('ground', () => sweetened(base, 'ground', { tint: true }));
    else if (x.name === 'chocolate-river') next = mine('river', () => sweetened(base, 'river', { flow: true }));
    // the life on the ground (./life.ts): pale with the land by the zones, half as much (SOFT_PALE), each its own material
    else if ((LIFE_MESHES as readonly string[]).includes(x.name)) next = mine(x.name, () => sweetened(base, x.name, { soft: true }));
    else if (x.name === 'candies') {
      next = candies = mine('candies', () => { const c = sweetened(base, 'candies'); c.emissive.set(CANDY_GLOW_COLOUR); return c; });
    }
    if (!next) return;
    was.push({ mesh: x, material: x.material });
    x.material = next;
  });
  const bg = scene.background as THREE.Color, fog = scene.fog as THREE.Fog;
  const sunWas = { power: o.sky.sun.intensity }, hemiWas = (hemi as THREE.HemisphereLight | null)?.intensity;
  const bgWas = bg.clone(), fogWas = fog.color.clone();
  const [cream0, cream1, cream2] = CREAM.map((c) => new THREE.Color(c));
  const [bg0, bg1, bg2] = BACKGROUND.map((c) => new THREE.Color(c)), [haze0, haze1, haze2] = HAZE.map((c) => new THREE.Color(c));
  const sparkle = buildSparkle(scene, g.groundY);
  const rgb = (hex: string) => new THREE.Vector3(...linear(hex));
  const skyOf = SEASON_SKY[season.now];
  const seasonSky = !skyOf ? null : {
    bands: [[rgb(skyOf.horizon), 'uH0', 'uH1'], [rgb(skyOf.mid), 'uM0', 'uM1'], [rgb(skyOf.top), 'uT0', 'uT1']] as const,
    back: new THREE.Color(skyOf.mid), haze: new THREE.Color(skyOf.haze),
  };

  scope.own(() => {
    for (const { mesh, material } of was) mesh.material = material;
    for (const m of own.values()) m.dispose();
    sparkle.points.removeFromParent(); sparkle.points.geometry.dispose(); sparkle.material.dispose();
    o.sky.sun.intensity = sunWas.power;
    if (hemi && hemiWas !== undefined) (hemi as THREE.HemisphereLight).intensity = hemiWas;
    bg.copy(bgWas); fog.color.copy(fogWas);
    for (const c of creams) c.material.color.copy(c.was);
    for (const d of o.dancers) { d.position.y = 0; d.rotation.y = 0; }
    U.uSweetSway.value = 0; U.uSweetGlow.value = 0; U.uSweetStreak.value = 0;
  });

  // whose ruby is back; with a debug value of the magic (its pictures) as its rubies would bring it: the k-th
  // character's from the magic of k + 1 rubies
  let forced: number | null = null;
  const back = () => o.characters.map((c, k) => (forced !== null ? forced >= (k + 1) * PART_MAGIC - 1e-6 : chainDone(ws, c)));
  // a zone's colour comes back over a second or so (dt 0: at once - the first frame, the debug value)
  const zones = [0, 0, 0, 0, 0].map(() => -1);
  const magic = followMagic(() => sweetMagicOf(ws, o.characters), (m, dt) => {
    const l = sweetLook(m, back());
    const k = dt > 0 ? damp(1.5, dt) : 1;
    l.zones.forEach((p, i) => { zones[i] = zones[i] < 0 ? p : zones[i] + (p - zones[i]) * k; U.uSweetPale.value[i] = zones[i]; });
    U.uSweetPale.value[5] = l.pale;
    U.uSweetSway.value = l.sway; U.uSweetGlow.value = l.glow;
    U.uSweetFlow.value += dt * l.flow; U.uSweetStreak.value = l.life;
    if (candies) candies.emissiveIntensity = CANDY_GLOW * l.glow;
    bg.copy(bg0).lerp(bg1, Math.min(1, l.sky)).lerp(bg2, Math.max(0, l.sky - 1));
    // the dome: its three bands through the same steps as the colour behind it; the warm band and the glare with the Ruby
    const d = dome as THREE.ShaderMaterial | null;
    if (d) {
      for (const [band, u0, u1] of [[SWEET_SKY_STEPS.horizon, 'uH0', 'uH1'], [SWEET_SKY_STEPS.mid, 'uM0', 'uM1'], [SWEET_SKY_STEPS.top, 'uT0', 'uT1']] as const) {
        const v = d.uniforms[u0].value as THREE.Vector3;
        v.set(...band[0]).lerp(new THREE.Vector3(...band[1]), Math.min(1, l.sky)).lerp(new THREE.Vector3(...band[2]), Math.max(0, l.sky - 1));
        (d.uniforms[u1].value as THREE.Vector3).copy(v);
      }
      d.uniforms.uGlow.value = l.ruby;
      if (seasonSky) for (const [color, ...names] of seasonSky.bands) for (const n of names) (d.uniforms[n].value as THREE.Vector3).copy(color);
    }
    for (const c of creams) c.material.color.copy(cream0).lerp(cream1, Math.min(1, l.cream)).lerp(cream2, Math.max(0, l.cream - 1)).lerp(frost, winter ? WINTER_CREAM.share : 0);
    fog.color.copy(haze0).lerp(haze1, Math.min(1, l.sky)).lerp(haze2, Math.max(0, l.sky - 1));
    if (seasonSky) { bg.copy(seasonSky.back); fog.color.copy(seasonSky.haze); }
    o.sky.sun.intensity = l.sun;
    if (hemi) (hemi as THREE.HemisphereLight).intensity = l.hemi;
    o.scenery.spin(dt, l.carousel);
    // the creatures: the caramel butterflies come (two over each zone, no size until the magic brings them), the bears hop higher
    o.creatures.life(l.life, l.butterflies);
    sparkle.material.uniforms.uOpacity.value = l.sparkle;
    sparkle.points.visible = l.sparkle > 0;
    const t = uTime.value;
    o.dancers.forEach((d, i) => {
      d.position.y = DANCE_HOP * Math.abs(Math.sin(t * 4 + i * 1.3)) * l.dance;
      d.rotation.y = DANCE_TURN * Math.sin(t * 2 + i) * l.dance;
    });
  });
  return {
    get value() { return magic.value; },
    get target() { return magic.target; },
    update: (dt) => magic.update(dt),
    set: (v) => { forced = v === null ? null : clamp01(v); magic.set(v); },
  };
}

/** The uniforms as the magic last laid them (the unit test reads them). */
export const sweetUniforms = U;
