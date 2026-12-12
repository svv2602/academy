import * as THREE from 'three';
/**
 * Prints on the ground (WORLD-15, the tracks): a module of its own - no texture drawn on a canvas as it loads, so the
 * worlds' tests load it as it is. What a world lays them along, and takes away.
 */
export interface Tracks {
  /** Lays paw prints along `lines` (each a line of points on the ground), the ones laid before taken away. */
  lay(lines: readonly (readonly { x: number; z: number }[])[]): void;
  /** How many prints lie now. */
  readonly count: number;
  /** Takes the prints out of the scene (leaving the world). */
  dispose(): void;
}

/**
 * The prints of the animals, each a few flat ovals in a print's own frame (m; x across, z toward its toes): [x, z, rx, rz]
 * and a turn (rad). `paw` - the squirrel's of the forest (a pad and three toes), as it was. Drawn the same on the ground
 * and on a card (`drawPrint`), so a card matches the trail laid in the world (the reserve's tracks, WORLD-15).
 */
export const PRINTS = {
  paw: [[0, -0.02, 0.07, 0.07], [-0.06, 0.07, 0.03, 0.03], [0, 0.09, 0.03, 0.03], [0.06, 0.07, 0.03, 0.03]],
  // the squirrel's hop, the four feet of one landing: the two long hind feet ahead, side by side, the two small front
  // ones behind them, close together - at the size of the forest's squirrel's paws (the customer, 2026-12-12: «следы
  // должны быть соразмерны со своими владельцами»)
  squirrel: [[-0.042, 0.05, 0.02, 0.036, 0.15], [0.042, 0.05, 0.02, 0.036, -0.15], [-0.02, -0.045, 0.013, 0.015], [0.02, -0.045, 0.013, 0.015]],
  // the hare: two long hind feet ahead, side by side, the two small front ones behind, one after the other
  hare: [[-0.045, 0.07, 0.028, 0.075], [0.045, 0.07, 0.028, 0.075], [0, -0.06, 0.022, 0.032], [0, -0.14, 0.022, 0.032]],
  // `lis`: a paw with four toes (the ids are the animals' own words: the first world's names stay out of shared code)
  lis: [[0, -0.03, 0.045, 0.04], [-0.048, 0.04, 0.02, 0.026], [-0.016, 0.075, 0.02, 0.027], [0.016, 0.075, 0.02, 0.027], [0.048, 0.04, 0.02, 0.026]],
  // the badger: a wide pad and five toes in a row
  badger: [[0, -0.02, 0.085, 0.042], [-0.085, 0.06, 0.02, 0.024], [-0.042, 0.075, 0.02, 0.024], [0, 0.08, 0.02, 0.024], [0.042, 0.075, 0.02, 0.024], [0.085, 0.06, 0.02, 0.024]],
  // the roe and the boar: two halves of a hoof; the boar's two dewclaws behind
  roe: [[-0.032, 0, 0.026, 0.08, -0.12], [0.032, 0, 0.026, 0.08, 0.12]],
  boar: [[-0.036, 0.02, 0.032, 0.062, -0.1], [0.036, 0.02, 0.032, 0.062, 0.1], [-0.06, -0.09, 0.016, 0.016], [0.06, -0.09, 0.016, 0.016]],
  // a bird: three thin toes ahead and one behind
  bird: [[0, 0.05, 0.013, 0.065], [-0.045, 0.03, 0.013, 0.06, 0.7], [0.045, 0.03, 0.013, 0.06, -0.7], [0, -0.045, 0.013, 0.04]],
  bear: [[0, -0.04, 0.1, 0.065], [-0.095, 0.06, 0.025, 0.03], [-0.048, 0.085, 0.025, 0.03], [0, 0.095, 0.025, 0.03], [0.048, 0.085, 0.025, 0.03], [0.095, 0.06, 0.025, 0.03]],
} as const satisfies Record<string, readonly (readonly number[])[]>;
export type PrintKind = keyof typeof PRINTS;
export const PRINT_KINDS = Object.keys(PRINTS) as PrintKind[];

/** How far a print reaches from its middle, m (the largest of its ovals' reaches). */
export function printReach(kind: PrintKind): number {
  return Math.max(...PRINTS[kind].map(([x, z, rx, rz]) => Math.hypot(x, z) + Math.max(rx, rz)));
}

/**
 * Draws the print `kind` onto a canvas: its middle at (cx, cy), `px` pixels a metre, its toes up, in `color`.
 */
export function drawPrint(x: CanvasRenderingContext2D, kind: PrintKind, cx: number, cy: number, px: number, color: string): void {
  x.fillStyle = color;
  for (const [ox, oz, rx, rz, turn = 0] of PRINTS[kind] as readonly (readonly number[])[]) {
    x.beginPath(); x.ellipse(cx + ox * px, cy - oz * px, rx * px, rz * px, turn, 0, Math.PI * 2); x.fill();
  }
}

/** m between two prints, and how far a print lies off the middle of its line (left, right, left...). */
const PRINT_STEP = 0.55, PRINT_SIDE = 0.12, PRINTS_MAX = 600;

/** How a line of prints is laid (`createTracks`); each left out - the tracks as they were. */
export interface TracksLook {
  /** m between two prints (PRINT_STEP). */
  step?: number;
  /** m a print lies off the middle of its line, left and right in turn (PRINT_SIDE); 0 - every print on the line (a hop). */
  side?: number;
  /** The print's size against PRINTS (1.4: a little larger than the paw, seen from behind her on a phone). */
  scale?: number;
  /** A halo under every oval, wider by HALO, in this colour (a print pressed into snow: its blue shade); none - no halo. */
  halo?: string;
}
/** How much wider an oval's halo is than the oval (m added to each radius). */
export const HALO = 0.014;
const INK = '#4a2f17';

/**
 * Paw prints on the ground (WORLD-15): one instanced mesh of small flat shapes, a plain colour with no light (seen the
 * same on every level of quality: no shadow, no texture), a few centimetres over the ground and drawn over it
 * (polygon offset), so the grass of a level of quality does not cover them; they never fade. A halo (`look.halo`) is
 * part of the same mesh, laid before the prints: still one draw.
 */
export function createTracks(scene: THREE.Scene, groundY: (x: number, z: number) => number, kind: PrintKind = 'paw', look: TracksLook = {}): Tracks {
  const ovals = PRINTS[kind] as readonly (readonly number[])[];
  const oval = (x: number, z: number, rx: number, rz: number, turn: number) =>
    new THREE.CircleGeometry(1, rx > 0.05 ? 10 : 8).scale(rx, rz, 1).rotateZ(-turn).translate(x, z, 0);
  // a print: its ovals, flat, its toes toward +z; the halos first (drawn under the ovals: one mesh draws in index order)
  const parts: [THREE.BufferGeometry, THREE.Color][] = [];
  if (look.halo) { const c = new THREE.Color(look.halo); for (const [x, z, rx, rz, turn = 0] of ovals) parts.push([oval(x, z, rx + HALO, rz + HALO, turn), c]); }
  const ink = new THREE.Color(INK);
  for (const [x, z, rx, rz, turn = 0] of ovals) parts.push([oval(x, z, rx, rz, turn), ink]);
  const geo = new THREE.BufferGeometry();
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (const [p, c] of parts) {
    const base = pos.length / 3, a = p.getAttribute('position');
    for (let i = 0; i < a.count; i++) { pos.push(a.getX(i), 0, -a.getY(i)); col.push(c.r, c.g, c.b); }    // laid flat: its y becomes -z
    const ix = p.getIndex()!;
    for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    p.dispose();
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, PRINTS_MAX);
  mesh.name = 'tracks'; mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 1;
  scene.add(mesh);
  // a print a little larger than a squirrel's paw: seen from the camera behind her on a phone
  const s = look.scale ?? 1.4, step = look.step ?? PRINT_STEP, sideOff = look.side ?? PRINT_SIDE;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(s, 1, s);
  return {
    get count() { return mesh.count; },
    lay(lines) {
      let n = 0;
      for (const line of lines) {
        let k = 0;
        for (let i = 0; i < line.length - 1 && n < PRINTS_MAX; i++) {
          const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
          if (len < 1e-3) continue;
          const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, yaw = Math.atan2(dx, dz);
          for (let d = 0; d < len && n < PRINTS_MAX; d += step, k++) {
            const side = (k % 2 ? 1 : -1) * sideOff, x = a.x + dx * d + dz * side, z = a.z + dz * d - dx * side;
            mesh.setMatrixAt(n++, m4.compose(at.set(x, groundY(x, z) + 0.04, z), q.setFromAxisAngle(up, yaw), one));
          }
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}
