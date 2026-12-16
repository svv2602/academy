/**
 * The new heroine's dress and hair in a colour of the palette (the customer 2026-12-11: «про цвет платьев и волос - оба
 * варианта»): a dress or a hairdo comes in its own colour, and the fitting room re-paints it, free, keeping its shading.
 * Only the texels of its own part of the atlas (tools/hero/parts.py) are painted, and of them only those of its main hue:
 * a white apron or collar, a daisy or a hairband of another colour stay as they are.
 */
import * as THREE from 'three';

/**
 * The texels of a part: their indices in the atlas (row by row), the mean lightness of them, for the shading, and the
 * part's own colour (`#rrggbb`: the main hue, their mean saturation and lightness) - what another part takes to look like it.
 */
export interface PartTexels { texels: Uint32Array; mean: number; hex: string }

/**
 * The texels the triangles of `part` cover in a `w`×`h` atlas (their centres inside a triangle of its UVs, then one
 * texel around them, so a sampled edge shows no line of the old colour).
 */
export function partCover(uv: ArrayLike<number>, part: ArrayLike<number>, index: ArrayLike<number>, want: readonly number[], w: number, h: number): Uint8Array {
  const mask = new Uint8Array(w * h), keep = new Set(want);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    if (!keep.has(Math.round(part[a]))) continue;
    const ax = uv[2 * a] * w, ay = uv[2 * a + 1] * h, bx = uv[2 * b] * w, by = uv[2 * b + 1] * h, cx = uv[2 * c] * w, cy = uv[2 * c + 1] * h;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
        const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) mask[y * w + x] = 1;
      }
    }
  }
  const grown = mask.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h) grown[Y * w + X] = 1;
    }
  }
  return grown;
}

const BINS = 36, DARK = 0.3;
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };

/**
 * Of the covered texels, those of the main hue: the most texels with some colour (saturation over 0.12) fall in its
 * bin of 10°; kept are the texels within 0.07 of it with saturation over 0.08 - not white, grey, or another colour -
 * and of a lightness within 0.28 of their median: her own hair's salmon bow is near the hue of the brown hair, but
 * much lighter (the atlas: the hair 0.1-0.4, the bow 0.6-0.7). In `hair` are kept too the near-black texels (lightness under
 * 0.12), the dark ones (under 0.3) within 0.15 of the hue and the greyish ones (saturation under 0.2) under 0.5: the shade of a dark hairdo; a bow or a band of another colour stays, and a dress
 * keeps its dark embroidery.
 */
export function mainHue(rgba: ArrayLike<number>, cover: Uint8Array, hair = false): PartTexels {
  const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  const idx: number[] = [], hue: number[] = [], sat: number[] = [], light: number[] = [];
  const bins = new Float64Array(BINS);
  for (let i = 0; i < cover.length; i++) {
    if (!cover[i]) continue;
    col.setRGB(rgba[4 * i] / 255, rgba[4 * i + 1] / 255, rgba[4 * i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    idx.push(i); hue.push(hsl.h); sat.push(hsl.s); light.push(hsl.l);
    if (hsl.s > 0.12) bins[Math.floor(hsl.h * BINS) % BINS] += 1;
  }
  let best = 0;
  for (let b = 1; b < BINS; b++) if (bins[b] > bins[best]) best = b;
  // the hue of the main bin and its neighbours, weighted, so a hue on a bin's edge is not cut in two
  let sx = 0, sy = 0;
  for (let k = -1; k <= 1; k++) {
    const b = (best + k + BINS) % BINS, a = ((b + 0.5) / BINS) * 2 * Math.PI;
    sx += Math.cos(a) * bins[b]; sy += Math.sin(a) * bins[b];
  }
  const main = ((Math.atan2(sy, sx) / (2 * Math.PI)) + 1) % 1;
  const near: number[] = [];
  // the dark shade of a hairdo drifts in hue or greys: the dark buns kept violet-black patches in pink
  const shade = (k: number) => hair && (light[k] < 0.12 || (light[k] < DARK && hueGap(hue[k], main) < 0.15) || (light[k] < 0.5 && sat[k] < 0.2));
  for (let k = 0; k < idx.length; k++) if ((sat[k] > 0.08 && hueGap(hue[k], main) < 0.07) || shade(k)) near.push(k);
  const ls = near.map((k) => light[k]).sort((a, b) => a - b), median = ls.length ? ls[ls.length >> 1] : 0.5;
  const out: number[] = [];
  let sum = 0, sumS = 0;
  for (const k of near) if (Math.abs(light[k] - median) <= 0.28) { out.push(idx[k]); sum += light[k]; sumS += sat[k]; }
  const mean = out.length ? sum / out.length : 0.5;
  const hex = `#${col.setHSL(main, out.length ? sumS / out.length : 0, mean, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace)}`;
  return { texels: Uint32Array.from(out), mean, hex };
}

/**
 * Paints `part`'s texels in `hex` into `rgba` (from `orig`, the atlas as loaded): its hue and saturation, a lightness of
 * the colour's own moved by the texel's against the part's mean (×1.2, as the old heroine's re-paint). Null puts the
 * texels back as they were.
 */
export function paintPart(rgba: Uint8ClampedArray, orig: ArrayLike<number>, part: PartTexels, hex: string | null): void {
  const { texels, mean } = part;
  if (hex === null) {
    for (const i of texels) for (let c = 0; c < 3; c++) rgba[4 * i + c] = orig[4 * i + c];
    return;
  }
  const t = { h: 0, s: 0, l: 0 }, hsl = { h: 0, s: 0, l: 0 }, col = new THREE.Color();
  new THREE.Color(hex).getHSL(t, THREE.SRGBColorSpace);
  for (const i of texels) {
    col.setRGB(orig[4 * i] / 255, orig[4 * i + 1] / 255, orig[4 * i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    col.setHSL(t.h, t.s, Math.min(0.92, Math.max(0.04, t.l + (hsl.l - mean) * 1.2)), THREE.SRGBColorSpace);
    const o = col.getHex(THREE.SRGBColorSpace);
    rgba[4 * i] = o >> 16; rgba[4 * i + 1] = (o >> 8) & 255; rgba[4 * i + 2] = o & 255;
  }
}

/** The parts drawn from both sides: her own hair (1), the hairdos (30-49) and her hair's copy under a helmet (70). */
export const HAIR_SIDES = [[1, 1], [30, 49], [70, 70]] as const;

/**
 * Her hair seen from behind too: the hairdos are open shells with slits between their locks, and the world showed through
 * them (the customer 2026-12-14: «сквозь прическу виден мир»). The material is drawn from both sides and a back face of
 * any other part is dropped, so the body and the dresses look as before. Chained into the material's own onBeforeCompile.
 */
/**
 * The hair cut under a closed hat (./gear.ts HAT_CLIP): her hair is not drawn inside an upright cylinder over the hat's
 * `floor` (within `inner` of its middle; RIM_SHARE of it outside) over the hat's lowest point, in the hat's space (`inv`: world -> the hat's base, its middle at 0) - locks and buns through a cone,
 * a brim or a cap's top (the lead 2026-12-14). `r` 0: no hat, nothing cut.
 */
export interface HatClip { readonly inv: { value: THREE.Matrix4 }; readonly r: { value: number }; readonly floor: { value: number }; readonly inner: { value: number } }
export function hatClip(): HatClip { return { inv: { value: new THREE.Matrix4() }, r: { value: 0 }, floor: { value: 0 }, inner: { value: 0 } }; }
/** How high over the hat's lowest point the cut begins under a tall hat (m of the hat's space): the hair under its rim stays. */
export const HAT_FLOOR = 0.004;
/** Outside `inner` the cut begins this share of `floor` up (a bun stood out of a low cap's bulging side; from its rim, the hair beside it showed hollow). */
export const RIM_SHARE = 0.5;
/** The cut reaches this many times the hat's radius: a tail's tip or a bun that stood out of a closed hat above its floor is hidden whole, not in scraps (2026-12-15). */
export const HAT_REACH = 1.9;
/** Beyond this share of the hat's radius the cut begins at the hat's base: what stands out of the rim is no hair under the hat. */
export const HAT_OUT = 1.05;
/** Her own hair's flick at the nape stood out behind a closed hat as a tuft (the lead 2026-12-16): hair of the own hairdo this far from the hat's middle (m, whatever the hat's width) behind it and not deeper under its base (m) is cut whole. */
export const OWN_FLICK = 0.15, OWN_DEEP = 0.2;
/** The ponytail has a tail at the nape (her own hair has none to cut: the box cut a hole in its nape): under a closed hat the box behind the head (this far back in hat radii, this deep under its base in m, this wide in radii) is cut whole, not left as a flat piece (2026-12-15). */
export const TAIL_BACK = 0.5, TAIL_DEEP = 0.09, TAIL_WIDE = 1.2;
export function hairBothSides(m: THREE.Material, clip?: HatClip): void {
  const own = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.side = THREE.DoubleSide;
  const hair = HAIR_SIDES.map(([a, b]) => `(_part > ${(a - 0.5).toFixed(1)} && _part < ${(b + 0.5).toFixed(1)})`).join(' || ');
  m.onBeforeCompile = (sh, renderer) => {
    own(sh, renderer);
    const part = sh.vertexShader.includes('attribute float _part;') ? '' : '\nattribute float _part;';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${part}\nvarying float vHairSide;\nvarying float vTail;\nvarying float vOwn;${clip ? '\nuniform mat4 hatInv;\nvarying vec3 vHatP;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHairSide = ${hair} ? 1.0 : 0.0;\nvTail = (_part > 29.5 && _part < 30.5) ? 1.0 : 0.0;\nvOwn = (_part > 0.5 && _part < 1.5) ? 1.0 : 0.0;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vHairSide;\nvarying float vTail;\nvarying float vOwn;${clip ? '\nuniform float hatR;\nuniform float hatFloor;\nuniform float hatIn;\nvarying vec3 vHatP;' : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (!gl_FrontFacing && vHairSide < 0.5) discard;${clip
        ? `\nif (vHairSide > 0.5 && hatR > 0.0 && vHatP.y > (length(vHatP.xz) < hatIn ? hatFloor : length(vHatP.xz) > hatR * ${HAT_OUT.toFixed(2)} ? ${HAT_FLOOR.toFixed(4)} : hatFloor * ${RIM_SHARE.toFixed(2)} + ${HAT_FLOOR.toFixed(4)}) && dot(vHatP.xz, vHatP.xz) < hatR * hatR * ${(HAT_REACH * HAT_REACH).toFixed(2)}) discard;\nif (vOwn > 0.5 && vHairSide > 0.5 && hatR > 0.0 && vHatP.z < 0.0 && length(vHatP.xz) > ${OWN_FLICK.toFixed(2)} && vHatP.y > -${OWN_DEEP.toFixed(3)}) discard;\nif (vTail > 0.5 && vHairSide > 0.5 && hatR > 0.0 && vHatP.z < -hatR * ${TAIL_BACK.toFixed(2)} && vHatP.y > -${TAIL_DEEP.toFixed(3)} && abs(vHatP.x) < hatR * ${TAIL_WIDE.toFixed(2)}) discard;` : ''}`);
    if (clip) {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvHatP = (hatInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.uniforms.hatInv = clip.inv;
      sh.uniforms.hatR = clip.r;
      sh.uniforms.hatFloor = clip.floor;
      sh.uniforms.hatIn = clip.inner;
    }
  };
  m.customProgramCacheKey = () => `${key()}|hairSides${clip ? '|hatClip' : ''}`;
}
