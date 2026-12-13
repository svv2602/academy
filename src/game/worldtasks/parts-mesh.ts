/**
 * One mesh of many parts for a show of a task in the world (./compose.ts, ./flock.ts): every part a template - a
 * geometry with its colours (a `color` attribute), its own matrix and brightness, on or off - written into one buffer,
 * one draw call, no shadow. The buffer is written whole and only when the show asks (something moved). A part off is
 * written with no area. Numbers are cells of one texture of digits on square cards, drawn unlit so they read in any
 * light (the evening, the shade, the winter glow).
 */
import * as THREE from 'three';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { PALETTE } from '../../core/style';

/**
 * The round card under a number: a warm cream under the bloom's threshold (src/core/renderer.ts, 0.9; linear luminance
 * ~0.72). The card is drawn unlit: the near-white #fff8e8 it was glowed at q2 into a blur that took the number with it
 * (the gate of 2026-12-12, the feeders of the Sky Islands). The number is in the game's ink, dark on light.
 */
export const CARD = '#e8dcc0';

/** The highest number a card shows. */
export const TOP_NUMBER = 20;

// ---- the digits: one texture, a cell a number, cell 0 plain white (the parts without a number) ----
const COLS = 8, ROWS = 4, CELL = 128;
let digits: THREE.Texture | null | undefined;
function digitsTexture(): THREE.Texture | null {
  if (digits !== undefined) return digits;
  const text = Array.from({ length: TOP_NUMBER + 1 }, (_, n) => String(n)).join('');
  digits = labelTexture(COLS * CELL, ROWS * CELL, canvasFont(700, 72), text, (x) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, CELL, CELL);
    for (let n = 0; n <= TOP_NUMBER; n++) {
      const i = n + 1, cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2;
      x.fillStyle = CARD; x.beginPath(); x.arc(cx, cy, 56, 0, Math.PI * 2); x.fill();
      x.fillStyle = PALETTE.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(n), cx, cy + 6);
    }
  });
  return digits;
}
/** The uv corner (u0, v0) and size of the cell of `n` (null: the plain white cell). */
function cellOf(n: number | null): [number, number, number, number] {
  const i = n === null ? 0 : Math.min(TOP_NUMBER, Math.max(0, n)) + 1;
  return [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS, 1 / COLS, 1 / ROWS];
}

/** A geometry in one colour (its `color` attribute). */
export function painted(g: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** A template part: non-indexed, with position, normal, color, uv and `aFlat` (1: unlit, a number's card). */
export interface Template { pos: Float32Array; nor: Float32Array; col: Float32Array; uv: Float32Array; flat: number; n: number }

/** A template of `g` (its colours as they are, white where it has none); `cell` - the number it shows (a card). */
export function template(g: THREE.BufferGeometry, cell: number | null = null, flat = 0): Template {
  const ng = g.index ? g.toNonIndexed() : g;
  if (!ng.getAttribute('normal')) ng.computeVertexNormals();
  const n = ng.getAttribute('position').count;
  const col = ng.getAttribute('color') ? new Float32Array((ng.getAttribute('color') as THREE.BufferAttribute).array) : new Float32Array(n * 3).fill(1);
  const [u0, v0, du, dv] = cellOf(cell);
  const uvSrc = cell !== null ? ng.getAttribute('uv') : null;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    if (uvSrc) uv.set([u0 + uvSrc.getX(i) * du, v0 + uvSrc.getY(i) * dv], i * 2);
    else uv.set([u0 + du * 0.5, v0 + dv * 0.5], i * 2);
  }
  const t = { pos: new Float32Array((ng.getAttribute('position') as THREE.BufferAttribute).array), nor: new Float32Array((ng.getAttribute('normal') as THREE.BufferAttribute).array), col, uv, flat, n };
  if (ng !== g) ng.dispose();
  return t;
}

/** The same template in another colour: its colours multiplied by `colour` (a bird of the other group). */
export function tinted(t: Template, colour: string): Template {
  const c = new THREE.Color(colour), col = new Float32Array(t.col.length);
  for (let i = 0; i < t.n; i++) { col[i * 3] = t.col[i * 3] * c.r; col[i * 3 + 1] = t.col[i * 3 + 1] * c.g; col[i * 3 + 2] = t.col[i * 3 + 2] * c.b; }
  return { ...t, col };
}

/** A number's card: a square facing +z, its foot at its middle. */
export const card = (n: number): Template => template(new THREE.PlaneGeometry(1, 1), n, 1);

/** One part of the scene: a template where it stands now, how bright (1 - as it is), whether it is drawn. */
export interface Part { t: Template; m: THREE.Matrix4; bright: number; on: boolean }

/** The one mesh of `parts` (the list is fixed once it is made), named `name`; `write` puts the parts as they are now into it. */
export function partsMesh(parts: readonly Part[], name: string): { mesh: THREE.Mesh; write(): void; dispose(): void } {
  const total = parts.reduce((s, p) => s + p.t.n, 0);
  const geo = new THREE.BufferGeometry();
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3), U = new Float32Array(total * 2), F = new Float32Array(total);
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  geo.setAttribute('aFlat', new THREE.BufferAttribute(F, 1));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: digitsTexture(), alphaTest: 0.5, roughness: 0.8, flatShading: false });
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aFlat;\nvarying float vFlat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = aFlat;');
    // a number's card is drawn unlit: its colours as they are, in the evening and the shade
    sh.fragmentShader = 'varying float vFlat;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, vFlat);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'compose-flat';
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
  mesh.userData.noSnow = true;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  const write = () => {
    let o3 = 0, o2 = 0, o1 = 0;
    for (const p of parts) {
      const t = p.t;
      nm.getNormalMatrix(p.m);
      for (let i = 0; i < t.n; i++) {
        if (p.on) v.fromArray(t.pos, i * 3).applyMatrix4(p.m); else v.set(0, -1000, 0);
        v.toArray(P, o3);
        v.fromArray(t.nor, i * 3).applyMatrix3(nm).normalize().toArray(N, o3);
        C[o3] = Math.min(1, t.col[i * 3] * p.bright); C[o3 + 1] = Math.min(1, t.col[i * 3 + 1] * p.bright); C[o3 + 2] = Math.min(1, t.col[i * 3 + 2] * p.bright);
        U[o2] = t.uv[i * 2]; U[o2 + 1] = t.uv[i * 2 + 1];
        F[o1] = t.flat;
        o3 += 3; o2 += 2; o1++;
      }
    }
    for (const k of ['position', 'normal', 'color', 'uv', 'aFlat']) geo.getAttribute(k).needsUpdate = true;
    geo.computeBoundingSphere();
  };
  return { mesh, write, dispose: () => { geo.dispose(); material.dispose(); } };
}
