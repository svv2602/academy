/**
 * The sea's dolphin (./dolphin-play.ts), made of our own shapes (docs/worlds/style.md, no model): a body of rings along z
 * by a profile (a round brow, a step, a short rounded beak, a slim tail stem), a sickle of a back fin, two short flippers
 * pressed back, two flukes with a notch, a white eye with a pupil and a glint on each side, a pink cheek, a smile.
 * One geometry with the colours in its vertices, one material: one draw call. The tail waves by the material's own shader
 * (`dolphinMaterial`, no extra call).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const BACK = new THREE.Color('#6cc3f4'), BELLY = new THREE.Color('#fbf4e8'), FIN = new THREE.Color('#58b0e8'), PINK = new THREE.Color('#ff9bb5');
const DARK = new THREE.Color('#25405f'), WHITE = new THREE.Color('#ffffff');

function paint(g: THREE.BufferGeometry, c: THREE.Color | ((x: number, y: number, z: number, ny: number) => THREE.Color)) {
  const n = g.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const col = typeof c === 'function' ? c(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), g.attributes.normal ? g.attributes.normal.getY(i) : 0) : c;
    col.toArray(rgb, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.deleteAttribute('uv');
  return g;
}

const PROF: [number, number, number, number][] = [   // z, half-width, half-height, centre y
  [-1.45, 0.05, 0.08, 0.0], [-1.2, 0.09, 0.15, 0.0], [-0.85, 0.17, 0.27, 0.0], [-0.4, 0.3, 0.38, 0.0], [0.1, 0.42, 0.48, 0.0],
  [0.55, 0.43, 0.48, 0.02], [0.85, 0.39, 0.45, 0.08], [1.05, 0.32, 0.38, 0.13], [1.2, 0.24, 0.27, 0.1], [1.27, 0.14, 0.14, -0.02],
  [1.45, 0.115, 0.1, -0.07], [1.6, 0.075, 0.07, -0.08], [1.68, 0.0, 0.0, -0.08],
];
const curveOf = (k: number) => new THREE.CatmullRomCurve3(PROF.map((p) => new THREE.Vector3(p[0], p[k], 0)), false, 'centripetal');
const CW = curveOf(1), CH = curveOf(2), CY = curveOf(3);
const tAtZ = (z: number) => { let lo = 0, hi = 1; for (let s = 0; s < 20; s++) { const m = (lo + hi) / 2; if (CW.getPoint(m).x < z) lo = m; else hi = m; } return (lo + hi) / 2; };
const wAt = (z: number) => Math.max(0, CW.getPoint(tAtZ(z)).y), hAt = (z: number) => Math.max(0, CH.getPoint(tAtZ(z)).y), yAt = (z: number) => CY.getPoint(tAtZ(z)).y;

function body(): THREE.BufferGeometry {
  const N = 12, M = 26, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= M; i++) {
    const z = PROF[0][0] + (PROF[PROF.length - 1][0] - PROF[0][0]) * (i / M), w = wAt(z), h = hAt(z), y0 = yAt(z);
    for (let j = 0; j < N; j++) { const a = (j / N) * Math.PI * 2; pos.push(Math.cos(a) * w, y0 + Math.sin(a) * h, z); }
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) {
    const a = i * N + j, b = i * N + ((j + 1) % N), c = (i + 1) * N + j, d = (i + 1) * N + ((j + 1) % N);
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return paint((g.index ? g.toNonIndexed() : g), (_x, y, z) => {
    const rel = (y - yAt(z)) / Math.max(0.05, hAt(z));   // -1 belly .. 1 back
    return BELLY.clone().lerp(BACK, THREE.MathUtils.smoothstep(rel, -0.25, 0.35));
  });
}

function extrude(shape: THREE.Shape, depth: number, col: THREE.Color): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 1, curveSegments: 5 });
  g.translate(0, 0, -depth / 2);
  return paint((g.index ? g.toNonIndexed() : g), col);
}

const mirror = (pts: [number, number][], s: number) => pts.map(([x, y]) => [x * s, y] as [number, number]);
const poly = (pts: [number, number][]) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i + 1 < pts.length; i += 2) sh.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); sh.lineTo(pts[0][0], pts[0][1]); return sh; };

/** The dolphin in one geometry: the body by rings along z (nose to +z), fins, flukes, eyes, cheeks and the mouth; colours in the vertices. */
export function dolphinGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [body()];
  // dorsal fin: a small curved sickle on the back, leaning back
  const dorsal = poly([[0, 0], [0.1, 0.2], [0.3, 0.32], [0.12, 0.28], [-0.24, 0.0]]);
  const df = extrude(dorsal, 0.06, FIN); df.rotateY(-Math.PI / 2); df.translate(0, 0.38, 0.05); parts.push(df);
  // flippers: short petals pressed back along the sides (shape x = out, y = back)
  for (const s of [-1, 1]) {
    const g = extrude(poly(mirror([[0, 0], [0.1, 0.1], [0.24, 0.3], [0.1, 0.26], [0, 0.16]], s)), 0.045, FIN);
    g.rotateX(-Math.PI / 2); g.rotateZ(s * -0.75);
    g.translate(s * (wAt(0.5) - 0.02), -0.27, 0.55); parts.push(g);
  }
  // flukes: two lobes with a notch between them, in the x-z plane, trailing back from the tail stem
  for (const s of [-1, 1]) {
    const g = extrude(poly(mirror([[0, 0], [0.3, 0.0], [0.62, 0.3], [0.3, 0.22], [0, 0.13]], s)), 0.05, FIN);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.0, -1.4); parts.push(g);
  }
  for (const s of [-1, 1]) {
    // eye: set into the head, nearly flush, low and near the corner of the mouth; a blush under it
    const ez = 0.98, ex = s * (wAt(ez) - 0.03), ey = yAt(ez) + 0.02;
    const white = new THREE.SphereGeometry(0.105, 10, 6); white.scale(0.4, 1, 1); white.translate(ex, ey, ez); parts.push(paint(white.toNonIndexed(), WHITE));
    const pupil = new THREE.SphereGeometry(0.075, 8, 6); pupil.scale(0.3, 1, 1); pupil.translate(ex + s * 0.016, ey - 0.004, ez + 0.022); parts.push(paint(pupil.toNonIndexed(), DARK));
    const gl = new THREE.SphereGeometry(0.024, 6, 4); gl.scale(0.5, 1, 1); gl.translate(ex + s * 0.03, ey + 0.035, ez + 0.045); parts.push(paint(gl.toNonIndexed(), WHITE));
    const cheek = new THREE.SphereGeometry(0.08, 8, 6); cheek.scale(0.3, 0.7, 1); cheek.translate(s * (wAt(0.86) - 0.015), yAt(0.86) - 0.13, 0.86); parts.push(paint(cheek.toNonIndexed(), PINK));
    // the mouth: a thin line along the side of the beak, turned up at the corner under the eye
    const pts = [[1.6, -0.1], [1.4, -0.115], [1.22, -0.12], [1.08, -0.1], [0.98, -0.055]].map(([z, y]) => new THREE.Vector3(s * (wAt(z) * 0.985), y, z));
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.014, 4, false);
    parts.push(paint(tube.toNonIndexed(), DARK));
  }
  const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/** The dolphin's material: the colours of the vertices, a little glow of its own, the tail and the flukes waving by `wag` (m at the tip) in `time`. */
export function dolphinMaterial(): { material: THREE.MeshStandardMaterial; time: { value: number }; wag: { value: number } } {
  const time = { value: 0 }, wag = { value: 0.12 };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, emissive: new THREE.Color('#3a86c0'), emissiveIntensity: 0.35 });
  material.onBeforeCompile = (s) => {
    s.uniforms.uWagTime = time; s.uniforms.uWag = wag;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWagTime;\nuniform float uWag;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wgK = clamp(-transformed.z / 1.6, 0.0, 1.0);
        transformed.x += sin(uWagTime * 9.0 + transformed.z * 2.4) * uWag * wgK * wgK;`);
  };
  return { material, time, wag };
}
