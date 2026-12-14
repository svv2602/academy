import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from '../../core/style';
import { coverScene } from '../../game/snow';
import { isWinter } from '../../game/season';
import type { PrintGround } from '../../game/hero-prints';

/**
 * The hub in its winter (WORLD-31 step 2, docs/worlds/seasons.md «Облик по местах»: «снег, Древо в инее и фонариках»;
 * the concepts hub-winter and hub-winter-r2): the snow of the shaders on what faces the sky (src/game/snow.ts, no draw
 * call), a paler sun and a cooler, lilac sky. The snowflakes are the glade's motes falling (./glade-look.ts SNOWFLAKES).
 *
 * The hub's season is taken as it is entered, like a world's (src/game/travel.ts enterSeason; READY in
 * src/game/season.ts): its look is built once and does not change inside it.
 */
export const HUB_WINTER = {
  /** the sun a touch warm, the sky's light lilac-blue, the light from the snow below a white */
  sun: '#fff1e4', sky: '#e2e4fb', ground: '#eef0f8',
  /** the far plan and the fog: the lilac of a winter afternoon (the concept's) */
  background: '#d8d6ef',
} as const;

/** The name of the hub's sky light (its buildSky): the winter finds it by it. */
/**
 * What a foot leaves a print in on the hub (src/game/hero-prints.ts): its snow in the winter - the glade, round the
 * Tree; nothing in the summer (grass). The hub's ground (./index.ts) takes it as its `print`.
 */
export const hubPrint = (x: number, z: number): PrintGround | null => (isWinter() && Number.isFinite(x + z) ? 'snow' : null);

export const HUB_HEMI = 'hub-hemi';

/**
 * Lays the winter on the hub once everything stands: the lights and the haze, then the snow on every thing that may
 * take it but what `skip` names (the heroine, the cat). Returns how many materials took the snow.
 */
export function dressHubWinter(scene: THREE.Scene, sun: THREE.DirectionalLight, skip: (o: THREE.Object3D) => boolean): number {
  sun.color.set(HUB_WINTER.sun);
  const hemi = scene.getObjectByName(HUB_HEMI) as THREE.HemisphereLight | undefined;
  if (hemi) { hemi.color.set(HUB_WINTER.sky); hemi.groundColor.set(HUB_WINTER.ground); }
  if (scene.background instanceof THREE.Color) scene.background.set(HUB_WINTER.background);
  if (scene.fog) scene.fog.color.set(HUB_WINTER.background);
  return coverScene(scene, skip);
}

// ---------------------------------------------------------------------------------------------------------------------
// The things of the hub's winter: two meshes made once on the entry (docs/worlds/seasons.md «Бюджет»: the hub has room).
//   - the pack: the fir tree by the Tree (tiers under caps of snow, a trunk) and drifts - vertex colours, one call;
//   - the lights: the fir's garland, strings of lights along the Tree's low branches and from tip to tip, the star of
//     the fir (five rays, no other sign) - unlit vertex colours, one call; they glow by their colour (no light of their own).

/**
 * The fir tree (ялинка, «Ялинка за закономірністю», a later step plays its garland): between the arches of the sweets
 * and the sky, just past the roots, between the Tree and the wicket of the glade (./layout.ts WICKET) and off the place
 * she arrives at from the glade, seen as she walks in from the fairies' arch.
 */
export const FIR = { a: (249 / 180) * Math.PI, d: 7.8, h: 3.3, r: 1.25, tiers: 4 } as const;
export const firAt = () => ({ x: Math.sin(FIR.a) * FIR.d, z: Math.cos(FIR.a) * FIR.d });
/** m: the fir's collider. */
export const FIR_BLOCK = 1.0;

/** The garland's rows on the fir (one ring a tier), its bulbs a row and their colours in turn. */
export const GARLAND = { perRow: 9, colours: ['#ff5a6e', '#ffd24a', '#5ab4ff', '#6be08a'] } as const;
/** The strings of lights on the Tree: bulbs a metre, how far a string between two branch tips sags (m). */
export const TREE_LIGHTS = { perM: 1.8, sag: 0.9, colour: '#ffcf7a' } as const;

const FIR_GREEN = '#2f7d4f', FIR_DARK = '#25653f', SNOW_CAP = '#e4e9f5', BARK = '#7a4f33', STAR = '#ffd65a';
/** The drifts round the fir and by the arches' feet (angle, m from the middle, radius, height). */
const HUB_DRIFTS: readonly (readonly [number, number, number, number])[] = [
  [FIR.a + 0.12, FIR.d + 1.3, 1.2, 0.3], [FIR.a - 0.16, FIR.d - 0.9, 0.9, 0.25], [0.6, 15.5, 1.4, 0.35], [2.0, 15.8, 1.3, 0.3], [3.9, 15.2, 1.5, 0.35], [5.6, 15.6, 1.2, 0.3],
];

const m4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
function part(geo: THREE.BufferGeometry, color: string, at: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(at);
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.dispose();
  return g;
}

/** The fir's tiers, from the bottom: the y of its foot, its radius and height. Pure. */
export function firTiers(): { y: number; r: number; h: number }[] {
  const out = [], step = (FIR.h - 0.4) / FIR.tiers;
  for (let i = 0; i < FIR.tiers; i++) { const k = 1 - i / FIR.tiers; out.push({ y: 0.4 + i * step * 0.92, r: FIR.r * (0.35 + 0.65 * k), h: step * 1.55 }); }
  return out;
}

/** A flat star of `rays` rays (five: the fir's) standing up, `r` m to a ray's tip, facing +z: a prism of 2 x `rays` sides. */
export function starGeometry(r: number, depth = 0.08, rays = 5): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = rays * 2, inner = rays > 5 ? 0.5 : rays < 5 ? 0.3 : 0.45;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = i % 2 ? r * inner : r;
    const x = Math.sin(a) * k, y = Math.cos(a) * k;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** Where the bulbs of the fir's garland and of the Tree's strings are, with their colours. Pure (the test reads it). */
export function winterLights(branchCurves: readonly THREE.Curve<THREE.Vector3>[]): { at: THREE.Vector3; colour: string }[] {
  const out: { at: THREE.Vector3; colour: string }[] = [];
  const { x: fx, z: fz } = firAt();
  firTiers().forEach((t, row) => {
    // a ring a little above each tier's foot, on its surface
    const y = t.y + t.h * 0.18, r = t.r * 0.86;
    for (let i = 0; i < GARLAND.perRow; i++) {
      const a = (i / GARLAND.perRow) * Math.PI * 2 + row * 0.35;
      out.push({ at: new THREE.Vector3(fx + Math.sin(a) * r, y, fz + Math.cos(a) * r), colour: GARLAND.colours[(i + row) % GARLAND.colours.length] });
    }
  });
  // along each low branch, a little under it, then a sagging string to the next branch's tip
  const tips = branchCurves.map((c) => c.getPointAt(1));
  branchCurves.forEach((c, i) => {
    const n = Math.max(3, Math.round(c.getLength() * TREE_LIGHTS.perM));
    for (let k = 1; k <= n; k++) out.push({ at: c.getPointAt(0.25 + (0.75 * k) / n).add(new THREE.Vector3(0, -0.22, 0)), colour: TREE_LIGHTS.colour });
    const a = tips[i], b = tips[(i + 1) % tips.length], len = a.distanceTo(b), m = Math.max(2, Math.round(len * TREE_LIGHTS.perM));
    for (let k = 1; k < m; k++) {
      const t = k / m, p = a.clone().lerp(b, t);
      p.y -= 0.25 + Math.sin(t * Math.PI) * TREE_LIGHTS.sag;
      out.push({ at: p, colour: TREE_LIGHTS.colour });
    }
  });
  return out;
}

export interface HubWinterThings { pack: THREE.Mesh; lights: THREE.Mesh; star: THREE.Vector3 }

/** The winter's things of the hub into the scene; `block` gets the fir's collider. */
export function buildHubWinter(scene: THREE.Scene, branchCurves: readonly THREE.Curve<THREE.Vector3>[], block: (x: number, z: number, r: number) => void): HubWinterThings {
  const parts: THREE.BufferGeometry[] = [];
  const { x, z } = firAt();
  parts.push(part(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 7), BARK, m4(x, 0.3, z)));
  firTiers().forEach((t, i) => {
    parts.push(part(new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0), i % 2 ? FIR_DARK : FIR_GREEN, m4(x, t.y, z, i * 0.5, t.r, t.h, t.r)));
    // a cap of snow on the tier: a flatter cone just over its upper half
    parts.push(part(new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0), SNOW_CAP, m4(x, t.y + t.h * 0.5, z, i * 0.5, t.r * 0.56, t.h * 0.52, t.r * 0.56)));
  });
  for (const [a, d, r, h] of HUB_DRIFTS) {
    const dx = Math.sin(a) * d, dz = Math.cos(a) * d;
    parts.push(part(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), SNOW_CAP, m4(dx, -0.05, dz, a, r, h, r * 0.8)));
  }
  const packGeo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  packGeo.computeBoundingSphere();
  const packMat = mat.own('cloth', '#ffffff');
  packMat.vertexColors = true;
  packMat.flatShading = true;
  packMat.userData.noSnow = true;
  const pack = new THREE.Mesh(packGeo, packMat);
  pack.name = 'hub-winter-pack';
  pack.userData.noSnow = true;
  pack.castShadow = true; pack.receiveShadow = true;
  scene.add(pack);
  block(x, z, FIR_BLOCK);

  // the lights: a bulb an octahedron, the star on the fir's top facing the middle of the glade
  const lightParts: THREE.BufferGeometry[] = [];
  for (const l of winterLights(branchCurves)) lightParts.push(part(new THREE.OctahedronGeometry(0.1), l.colour, m4(l.at.x, l.at.y, l.at.z)));
  const top = firTiers().at(-1)!, star = new THREE.Vector3(x, top.y + top.h + 0.18, z);
  lightParts.push(part(starGeometry(0.3), STAR, m4(star.x, star.y, star.z, FIR.a + Math.PI)));
  const lightGeo = mergeGeometries(lightParts);
  for (const g of lightParts) g.dispose();
  lightGeo.computeBoundingSphere();
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  lightMat.userData.noSnow = true;
  const lights = new THREE.Mesh(lightGeo, lightMat);
  lights.name = 'hub-winter-lights';
  lights.userData.noSnow = true;
  scene.add(lights);
  return { pack, lights, star };
}
