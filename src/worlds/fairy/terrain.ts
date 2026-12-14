import * as THREE from 'three';
import { cloudShade } from '../../game/cloud-shade';
import { uTime } from '../../core/materials';
import { fbm, lerp, smoothstep, vnoise } from '../../core/util';
import { isWinter, season, type Season } from '../../game/season';
import type { PrintGround } from '../../game/hero-prints';
import { CASTLE, POND, ROOM, WORLD_R } from './layout';

/** The layout of the Fairy Kingdom lives in ./layout.ts; re-exported for the scenery and the sky. */
export { CASTLE, CHEST, CRYSTAL, PATCH, POND, SPAWN, UNICORN, WORLD_R } from './layout';
const POND_LEVEL = 0.2;
export const WATER_Y = POND_LEVEL - 0.38;
const PATH: [number, number][] = [[0, 16], [1, 5], [3.5, -5], [2, -13], [-4, -27], [-8, -42], [-8, -53]];

/** The point of the path nearest to x, z (its middle line, without the wobble of pathDist). */
export function nearestOnPath(x: number, z: number): { x: number; z: number } {
  let best = { x: PATH[0][0], z: PATH[0][1] }, bd = Infinity;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; best = { x: px, z: pz }; }
  }
  return best;
}

export function pathDist(x: number, z: number) {
  let best = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best + (vnoise(x * 0.5, z * 0.5) - 0.5) * 0.9;
}

/** Inside the room of the house (./secrets.ts): its floor and walls, not the valley's relief. */
export const inRoom = (x: number, z: number) => Math.abs(x - ROOM.x) < ROOM.half + 2 && Math.abs(z - ROOM.z) < ROOM.half + 2;

/**
 * How far past the walls of the room its floor is the ground, m: as far as the camera behind her goes in the room (4.2 m
 * from her, ./secrets.ts) - the camera is kept 0.8 m over the ground (src/game/camera.ts), and the relief out there is
 * the hill beyond the valley's rim, which would lift it some 29 m over the room.
 */
export const ROOM_CAMERA_REACH = 6;
const underRoom = (x: number, z: number) => Math.abs(x - ROOM.x) < ROOM.half + ROOM_CAMERA_REACH && Math.abs(z - ROOM.z) < ROOM.half + ROOM_CAMERA_REACH;

export function height(x: number, z: number) {
  if (underRoom(x, z)) return ROOM.y;
  let h = (fbm(x * 0.028 + 7.3, z * 0.028 + 2.1) - 0.5) * 6 + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 0.5;
  const d = Math.hypot(x, z);
  const rim = smoothstep(WORLD_R - 6, WORLD_R + 40, d);
  h += rim * rim * 26 + smoothstep(WORLD_R - 6, WORLD_R + 10, d) * 2.5;
  const dc = Math.hypot(x - CASTLE.x, z - CASTLE.z);
  h = lerp(h, 4.5, 1 - smoothstep(11, 30, dc));
  const dp = Math.hypot(x - POND.x, z - POND.z);
  h = lerp(h, POND_LEVEL, 1 - smoothstep(POND.r + 1, POND.r + 11, dp));
  h -= 1.9 * (1 - smoothstep(POND.r - 4.5, POND.r + 0.6, dp));
  return h;
}

const C = (hex: string) => new THREE.Color(hex);
const grassA = C('#74c655'), grassB = C('#a6dd62'), grassC = C('#57b458'), pathC = C('#ecd49a'),
  sand = C('#f3e4b4'), bed = C('#4fa8a0'), far = C('#8fc7b4'), farTop = C('#b9dcd6');

/**
 * The winter of the kingdom (WORLD-31 step 1, the look of the concept «fairy-winter»): snow white with soft blue-lilac
 * hollows, the path trodden to a light warm beige, the pond's shore snow over its sand, the far hills a pale lilac.
 */
const snowA = C('#eef2fa'), snowB = C('#dde5f3'), snowC = C('#e6dff0'), pathW = C('#e3d3b8'),
  shoreW = C('#e8edf6'), farW = C('#d6dcef'), farTopW = C('#e4e6f4');

/** m round the castle the ground is its paved yard: no print on it, in any season. */
const CASTLE_YARD = 11;
/**
 * m from the pond's middle within which the shore is sand (a print in it); its edge by the water is wet (mud). Measured
 * as groundColor measures its sand, its ragged edge (`vnoise`) too: where the sand is two thirds and more (its band
 * POND.r + 0.2 .. + 2.2) - a print at the edge of it lay on what was drawn as grass (2026-12-12).
 */
const SHORE = POND.r + 0.9;
/**
 * What a foot leaves a print in (src/game/hero-prints.ts): the summer - the pond's sandy shore, wet by the water; the
 * winter (WORLD-31) - the snow everywhere but the water, the castle's yard and the room.
 */
export function printAt(x: number, z: number, winter = isWinter()): PrintGround | null {
  if (inRoom(x, z) || Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE_YARD || Math.hypot(x, z) > WORLD_R) return null;
  const h = height(x, z);
  if (h < WATER_Y + 0.02) return null;
  if (winter) return 'snow';
  if (Math.hypot(x - POND.x, z - POND.z) + vnoise(x * 0.9, z * 0.9) - 0.5 > SHORE) return null;
  return h < WATER_Y + 0.25 ? 'mud' : 'sand';
}

/**
 * The grass of the spring (WORLD-31 part b): young, lighter and fresher than the summer's; of the autumn: dried to gold
 * in its light patches, still green in its hollows; of the summer: a deeper, fuller green. The
 * ground of before (`grassA`..`grassC`) is no season's now: kept for a season not listed.
 */
const GRASS: Partial<Record<Season, readonly [THREE.Color, THREE.Color, THREE.Color]>> = {
  spring: [C('#8edc62'), C('#c6ee7c'), C('#6cc85e')],
  autumn: [C('#8fb24e'), C('#d2c260'), C('#6f9c4a')],
  // the summer of its own (the customer 2026-12-12 «можно менять лето»): the green of the full summer, deeper than the
  // spring's and than the summer of before, its light patches a sunlit green
  summer: [C('#55ad42'), C('#8fcb4e'), C('#3c9440')],
};

export function groundColor(x: number, z: number, out: THREE.Color, winter = isWinter(), now: Season = season.now) {
  const n = fbm(x * 0.07 + 3, z * 0.07 + 9, 3), n2 = vnoise(x * 0.9, z * 0.9);
  const [gA, gB, gC] = GRASS[now] ?? [grassA, grassB, grassC];
  if (winter) out.copy(snowA).lerp(snowB, smoothstep(0.45, 0.8, n) * 0.8).lerp(snowC, smoothstep(0.6, 0.95, n2) * 0.4);
  else out.copy(gA).lerp(gB, smoothstep(0.35, 0.7, n)).lerp(gC, smoothstep(0.55, 0.9, n2) * 0.35);
  out.lerp(winter ? pathW : pathC, 1 - smoothstep(0.9, 1.9, pathDist(x, z)));
  const dp = Math.hypot(x - POND.x, z - POND.z);
  out.lerp(winter ? shoreW : sand, 1 - smoothstep(POND.r + 0.2, POND.r + 2.2, dp + (n2 - 0.5)));
  out.lerp(bed, 1 - smoothstep(POND.r - 3.5, POND.r - 0.6, dp));
  const d = Math.hypot(x, z);
  out.lerp(winter ? farW : far, smoothstep(WORLD_R, WORLD_R + 30, d)).lerp(winter ? farTopW : farTop, smoothstep(WORLD_R + 25, WORLD_R + 70, d));
  return out;
}

/** Tiling painterly mottling multiplied over the vertex colours, so the ground isn't one flat tone up close. */
function detailTexture(winter: boolean) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, N, N);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const wrap = (draw: (dx: number, dy: number) => void) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) draw(dx, dy); };
  for (let i = 0; i < 260; i++) { // soft light/dark blotches
    const x = rnd() * N, y = rnd() * N, r = 14 + rnd() * 46, light = rnd() > 0.5;
    wrap((dx, dy) => {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, light ? 'rgba(255,255,255,.16)' : winter ? 'rgba(160,170,200,.16)' : 'rgba(150,170,150,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
  g.lineCap = 'round';
  // short blade-like strokes; in the winter a few soft drifts of wind on the snow instead
  for (let i = 0; i < (winter ? 500 : 1500); i++) {
    const x = rnd() * N, y = rnd() * N, a = winter ? (rnd() - 0.5) * 0.5 : -1.57 + (rnd() - 0.5) * 1.2, l = (winter ? 10 : 4) + rnd() * 9;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,.22)' : winter ? 'rgba(150,160,195,.14)' : 'rgba(120,150,120,.22)'; g.lineWidth = 1 + rnd() * 1.5;
    wrap((dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

/**
 * The sun's light on the pond's bed (2026-12-07, the clear water of ./pond.ts): a net of bright lines swaying slowly on the
 * ground under the water only, brighter in the shallows - the ground's own shader, no draw call; elsewhere one branch
 * skips it.
 */
export function bedLight(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'varying vec3 vBedW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBedW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform float uTime;\nvarying vec3 vBedW;\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `{
    float dp = distance(vBedW.xz, vec2(${POND.x.toFixed(2)}, ${POND.z.toFixed(2)}));
    if (dp < ${(POND.r - 0.2).toFixed(2)} && vBedW.y < ${WATER_Y.toFixed(3)}) {
      vec2 p = vBedW.xz * 0.9;
      vec2 q = p + vec2(sin(uTime * 0.5 + p.y * 1.3), cos(uTime * 0.43 + p.x * 1.1)) * 0.5;
      float a = sin(q.x * 2.1 + uTime * 0.7) + sin(q.y * 2.3 - uTime * 0.6) + sin((q.x + q.y) * 1.6 + uTime * 0.45);
      float c = pow(clamp(1.0 - abs(a) * 0.9, 0.0, 1.0), 4.0);
      float shallow = 1.0 - smoothstep(0.2, 1.6, ${WATER_Y.toFixed(3)} - vBedW.y);
      outgoingLight += vec3(0.85, 1.0, 0.95) * c * (0.25 + 0.35 * shallow) * smoothstep(${(POND.r - 0.2).toFixed(2)}, ${(POND.r - 1.2).toFixed(2)}, dp);
    }
  }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fairy-ground|bed-light';
  return m;
}

export function buildTerrain(segments: number) {
  const size = 320, winter = isWinter();
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  // Pull vertices towards the centre so the play area gets most of the triangles.
  const col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z) / (size / 2);
    const k = 0.45 + 0.55 * Math.min(1, r) ** 1.5;
    x *= k; z *= k;
    pos.setXYZ(i, x, height(x, z), z);
    uv.setXY(i, x / 7, z / 7);
    groundColor(x, z, c, winter);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, cloudShade(bedLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map: detailTexture(winter) }))));
  mesh.receiveShadow = true;
  mesh.userData.noSnow = true; // its winter is in its own colours (groundColor), the path and the pond's bed among them
  return mesh;
}

/**
 * A round obstacle; with `top`, one she can be up on: from her feet at `top` and above it does not keep her out.
 * `away` - the place of a character not in the world yet (./characters.ts, WorldDef.inOrder): a walker (a point with
 * its height) passes it, a place being laid out (a point without one: a star, a glade) still keeps clear of it.
 */
export interface Collider { x: number; z: number; r: number; top?: number; away?: boolean }
export const colliders: Collider[] = [];

/** Keeps a walker out of props, deep water and the hills around the valley. */
export function resolve(p: { x: number; z: number; y?: number }, radius: number) {
  for (const c of colliders) {
    if (c.away && p.y !== undefined) continue;
    if (c.top !== undefined && p.y !== undefined && p.y >= c.top) continue;
    const dx = p.x - c.x, dz = p.z - c.z, min = c.r + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min;
    }
  }
  // the room of the house: its walls, not the valley's rim
  if (inRoom(p.x, p.z)) {
    const m = ROOM.half - radius;
    p.x = Math.min(ROOM.x + m, Math.max(ROOM.x - m, p.x)); p.z = Math.min(ROOM.z + m, Math.max(ROOM.z - m, p.z));
    return;
  }
  const dp = Math.hypot(p.x - POND.x, p.z - POND.z), wade = POND.r - 1.3;
  if (dp < wade) { p.x = POND.x + ((p.x - POND.x) / dp) * wade; p.z = POND.z + ((p.z - POND.z) / dp) * wade; }
  const d = Math.hypot(p.x, p.z);
  if (d > WORLD_R - 4) { p.x *= (WORLD_R - 4) / d; p.z *= (WORLD_R - 4) / d; }
}

/** Where a camera ray hits the ground (for tap-to-walk). */
export function raycastGround(origin: THREE.Vector3, dir: THREE.Vector3, out: THREE.Vector3) {
  let prev = 0;
  for (let t = 1; t < 160; t += 1) {
    const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
    if (y < height(x, z)) {
      let lo = prev, hi = t;
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (origin.y + dir.y * m < height(origin.x + dir.x * m, origin.z + dir.z * m)) hi = m; else lo = m;
      }
      out.set(origin.x + dir.x * hi, 0, origin.z + dir.z * hi);
      out.y = height(out.x, out.z);
      return true;
    }
    prev = t;
  }
  return false;
}
